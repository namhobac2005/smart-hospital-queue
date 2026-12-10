const router = require('express').Router();
const prisma = require('../prisma');
const {
  STAFF_ROLES,
  requireRole,
  requirePermission,
} = require('../middlewares/auth');
const { PRIORITY_REASONS, inferAgePriorityReason } = require('../queuePriority');

router.use(requireRole(...STAFF_ROLES));

// Ngày theo giờ Việt Nam (toISOString() trả giờ UTC nên 0h-7h sáng bị lùi 1 ngày)
const todayVN = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(),
  );

// Lấy (hoặc mở mới) hàng đợi của 1 phòng trong 1 ngày
router.post('/', async (req, res) => {
  const { clinic_id, date } = req.body;
  const queue_date = new Date(date || todayVN());
  const queue = await prisma.queues.upsert({
    where: { clinic_id_queue_date: { clinic_id, queue_date } },
    update: {},
    create: { clinic_id, queue_date },
  });
  res.json(queue);
});

// Danh sách đang chờ / đang khám (frontend gọi lặp mỗi vài giây để realtime)
router.get('/:id/entries', async (req, res) => {
  const rows = await prisma.$queryRaw`
    SELECT qe.q_entry_id, qe.ticket_num, qe.display_name, qe.priority,
           priority_log.reason AS priority_reason,
           qe.status, qe.check_in_at, qe.called_at, st.name AS service_name
    FROM queue_entries qe
    JOIN service_requests sr ON sr.service_req_id = qe.service_req_id
    JOIN service_types st    ON st.service_type_id = sr.service_type_id
    LEFT JOIN LATERAL (
      SELECT al.new_value->>'priority_reason' AS reason
      FROM audit_logs al
      WHERE al.entity_type = 'queue_entry'
        AND al.entity_id = qe.q_entry_id
        AND al.action = 'queue'
        AND al.new_value ? 'priority_reason'
      ORDER BY al.created_at DESC
      LIMIT 1
    ) priority_log ON true
    WHERE qe.queue_id = ${req.params.id}::uuid
      AND qe.status IN ('WAITING','CALLED','IN_SERVICE')
    ORDER BY CASE qe.status WHEN 'IN_SERVICE' THEN 0 WHEN 'CALLED' THEN 1 ELSE 2 END,
             qe.priority DESC, qe.check_in_at`;
  res.json(rows);
});

// Check-in: gọi hàm fn_check_in có sẵn trong database
router.post('/:id/check-in', async (req, res) => {
  const { service_req_id, priority, priority_reason: requestedReason } = req.body ?? {};
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (typeof service_req_id !== 'string' || !uuid.test(service_req_id))
    return res.status(400).json({ error: 'Yêu cầu dịch vụ không hợp lệ' });
  if (priority != null && (!Number.isInteger(priority) || priority < 0))
    return res.status(400).json({ error: 'Mức ưu tiên không hợp lệ' });
  if (requestedReason != null && !PRIORITY_REASONS.has(requestedReason))
    return res.status(400).json({ error: 'Lý do ưu tiên không hợp lệ' });
  const entry = await prisma.$transaction(async (tx) => {
    const serviceRequest = await tx.service_requests.findUnique({
      where: { service_req_id },
      select: {
        patient_id: true,
        service_types: { select: { default_priority: true } },
      },
    });
    if (!serviceRequest)
      return null;
    const agePriorityReason = await inferAgePriorityReason(tx, serviceRequest.patient_id);
    const priorityReason = requestedReason ?? agePriorityReason ??
      (Math.max(priority ?? 0, serviceRequest.service_types.default_priority) > 0 ? 'STAFF' : null);
    const level = priorityReason
      ? Math.max(1, priority ?? 0, serviceRequest.service_types.default_priority)
      : priority;
    const rows = await tx.$queryRaw`
      SELECT fn_check_in(
        ${req.params.id}::uuid, ${service_req_id}::uuid,
        ${level ?? null}::int, ${req.user.id}::uuid
      ) AS q_entry_id`;
    const entry = await tx.queue_entries.update({
      where: { q_entry_id: rows[0].q_entry_id },
      data: { priority: level ?? 0 },
    });
    if (priorityReason) {
      await tx.audit_logs.create({
        data: {
          action: 'queue',
          entity_type: 'queue_entry',
          entity_id: entry.q_entry_id,
          user_id: req.user.id,
          new_value: { priority_reason: priorityReason },
        },
      });
    }
    return entry;
  });
  if (!entry) return res.status(404).json({ error: 'Không tìm thấy yêu cầu dịch vụ' });
  res.status(201).json(entry);
});

// Gọi số tiếp theo. SKIP LOCKED để 2 bác sĩ bấm cùng lúc không gọi trùng 1 người
router.post('/:id/call-next', requirePermission('queue_board:edit'), async (req, res) => {
  const userId = req.user.id;
  const result = await prisma.$transaction(async (tx) => {
    const queues = await tx.$queryRaw`
      SELECT status FROM queues
      WHERE queue_id = ${req.params.id}::uuid
      FOR UPDATE`;
    if (!queues.length) return { error: 'Hàng đợi không tồn tại', status: 404 };
    if (queues[0].status !== 'OPEN')
      return { error: 'Hàng đợi đang đóng hoặc tạm ngưng', status: 409 };

    const rows = await tx.$queryRaw`
      UPDATE queue_entries SET status = 'CALLED', called_at = now()
      WHERE q_entry_id = (
        SELECT q_entry_id FROM queue_entries
        WHERE queue_id = ${req.params.id}::uuid AND status = 'WAITING'
        ORDER BY priority DESC, check_in_at
        LIMIT 1 FOR UPDATE SKIP LOCKED
      )
      RETURNING *`;
    if (!rows.length) return { error: 'Hàng đợi đang trống', status: 404 };
    await tx.$executeRaw`
      INSERT INTO queue_entry_status_histories (q_entry_id, from_status, status, changed_by)
      VALUES (${rows[0].q_entry_id}::uuid, 'WAITING', 'CALLED', ${userId}::uuid)`;
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: rows[0].q_entry_id,
        user_id: userId,
        old_value: { status: 'WAITING' },
        new_value: { status: 'CALLED' },
      },
    });
    return { entry: rows[0] };
  });

  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result.entry);
});

router.post(
  '/:id/auto-call-next',
  requireRole('doctor', 'nurse'),
  requirePermission('queue_board:view'),
  async (req, res) => {
    const userId = req.user.id;
    const result = await prisma.$transaction(async (tx) => {
      const queues = await tx.$queryRaw`
        SELECT status FROM queues
        WHERE queue_id = ${req.params.id}::uuid
        FOR UPDATE`;
      if (!queues.length) return { error: 'Hàng đợi không tồn tại', status: 404 };
      if (queues[0].status !== 'OPEN')
        return { error: 'Hàng đợi đang đóng hoặc tạm ngưng', status: 409 };

      const occupyingEntry = await tx.queue_entries.findFirst({
        where: {
          queue_id: req.params.id,
          status: { in: ['CALLED', 'IN_SERVICE'] },
        },
        select: { q_entry_id: true },
      });
      if (occupyingEntry)
        return { error: 'Phòng vẫn có lượt đang gọi hoặc đang khám', status: 409 };

      const rows = await tx.$queryRaw`
        UPDATE queue_entries SET status = 'CALLED', called_at = now()
        WHERE q_entry_id = (
          SELECT q_entry_id FROM queue_entries
          WHERE queue_id = ${req.params.id}::uuid AND status = 'WAITING'
          ORDER BY priority DESC, check_in_at
          LIMIT 1 FOR UPDATE SKIP LOCKED
        )
        RETURNING *`;
      if (!rows.length) return { error: 'Hàng đợi đang trống', status: 404 };

      await tx.$executeRaw`
        INSERT INTO queue_entry_status_histories (q_entry_id, from_status, status, changed_by)
        VALUES (${rows[0].q_entry_id}::uuid, 'WAITING', 'CALLED', ${userId}::uuid)`;
      await tx.audit_logs.create({
        data: {
          action: 'queue',
          entity_type: 'queue_entry',
          entity_id: rows[0].q_entry_id,
          user_id: userId,
          old_value: { status: 'WAITING' },
          new_value: { status: 'CALLED', reason: 'automatic_next_call' },
        },
      });
      return { entry: rows[0] };
    });

    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.entry);
  },
);

router.patch('/:id/status', requirePermission('queue_board:admin'), async (req, res) => {
  const { status } = req.body;
  if (!['OPEN', 'PAUSED', 'CLOSED'].includes(status))
    return res.status(400).json({ error: 'Trạng thái hàng đợi không hợp lệ' });

  const queue = await prisma.$transaction(async (tx) => {
    const previous = await tx.queues.findUniqueOrThrow({ where: { queue_id: req.params.id } });
    const updated = await tx.queues.update({
      where: { queue_id: req.params.id },
      data: { status },
    });
    await tx.queue_status_histories.create({
      data: {
        queue_id: updated.queue_id,
        status,
        changed_by: req.user.id,
      },
    });
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue',
        entity_id: updated.queue_id,
        user_id: req.user.id,
        old_value: { status: previous.status },
        new_value: { status },
      },
    });
    return updated;
  });
  res.json(queue);
});

module.exports = router;
