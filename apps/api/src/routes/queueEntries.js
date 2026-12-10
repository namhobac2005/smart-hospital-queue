const router = require('express').Router();
const prisma = require('../prisma');
const {
  STAFF_ROLES,
  requireRole,
  requirePermission,
} = require('../middlewares/auth');
const { PRIORITY_REASONS, inferAgePriorityReason } = require('../queuePriority');

router.use(requireRole(...STAFF_ROLES));

const todayVN = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

router.post('/:id/call', requirePermission('queue_board:edit'), async (req, res) => {
  const entry = await prisma.$transaction(async (tx) => {
    const updated = await tx.queue_entries.updateMany({
      where: { q_entry_id: req.params.id, status: 'WAITING' },
      data: { status: 'CALLED', called_at: new Date() },
    });
    if (!updated.count) return null;

    await tx.queue_entry_status_histories.create({
      data: {
        q_entry_id: req.params.id,
        from_status: 'WAITING',
        status: 'CALLED',
        changed_by: req.user.id,
      },
    });
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: req.params.id,
        user_id: req.user.id,
        old_value: { status: 'WAITING' },
        new_value: { status: 'CALLED' },
      },
    });
    return tx.queue_entries.findUnique({ where: { q_entry_id: req.params.id } });
  });
  if (!entry) return res.status(409).json({ error: 'Lượt khám không còn ở trạng thái chờ' });
  res.json(entry);
});

router.post('/:id/priority', requirePermission('queue_coord:admin'), async (req, res) => {
  const reason = req.body?.reason ?? 'STAFF';
  if (!PRIORITY_REASONS.has(reason))
    return res.status(400).json({ error: 'Lý do ưu tiên không hợp lệ' });
  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.queue_entries.findFirst({
      where: { q_entry_id: req.params.id, status: 'WAITING' },
      select: { q_entry_id: true, queue_id: true, priority: true },
    });
    if (!current) return null;

    const highest = await tx.queue_entries.aggregate({
      where: { queue_id: current.queue_id },
      _max: { priority: true },
    });
    const entry = await tx.queue_entries.update({
      where: { q_entry_id: current.q_entry_id },
      data: { priority: (highest._max.priority ?? 0) + 1 },
    });
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: current.q_entry_id,
        user_id: req.user.id,
        old_value: { priority: current.priority },
        new_value: { priority: entry.priority, priority_reason: reason },
      },
    });
    return entry;
  });
  if (!updated) return res.status(409).json({ error: 'Chỉ có thể ưu tiên lượt đang chờ' });
  res.json(updated);
});

router.post('/:id/transfer', requirePermission('queue_coord:admin'), async (req, res) => {
  const clinicId = req.body?.clinic_id;
  const serviceTypeId = req.body?.service_type_id;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (typeof clinicId !== 'string' || !uuid.test(clinicId) ||
      typeof serviceTypeId !== 'string' || !uuid.test(serviceTypeId))
    return res.status(400).json({ error: 'Phòng khám hoặc dịch vụ không hợp lệ' });

  const entry = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw`
      SELECT q_entry_id
      FROM queue_entries
      WHERE q_entry_id = ${req.params.id}::uuid
      FOR UPDATE`;
    if (!locked.length) return null;

    const current = await tx.queue_entries.findUnique({
      where: { q_entry_id: req.params.id },
      include: {
        queues: true,
        service_requests: { include: { registrations: true } },
      },
    });
    if (current.status !== 'WAITING') {
      const error = new Error('Chỉ có thể chuyển bệnh nhân đang chờ');
      error.code = 'QUEUE_ENTRY_CHANGED';
      throw error;
    }

    const options = await tx.$queryRaw`
      SELECT st.service_type_id, st.category, st.default_priority,
             doc.doctor_id, c.name AS clinic_name
      FROM clinics c
      JOIN departments d ON d.dept_id = c.dept_id
      JOIN clinic_service_types cst ON cst.clinic_id = c.clinic_id
      JOIN service_types st ON st.service_type_id = cst.service_type_id
      JOIN doctors doc ON doc.clinic_id = c.clinic_id
      JOIN users u ON u.user_id = doc.doctor_id
      WHERE c.clinic_id = ${clinicId}::uuid
        AND st.service_type_id = ${serviceTypeId}::uuid
        AND c.status = 'ACTIVE' AND d.status = 'ACTIVE' AND u.status = 'ACTIVE'
      ORDER BY doc.doctor_id
      LIMIT 1`;
    if (!options.length) {
      const error = new Error('Phòng khám không nhận dịch vụ này hoặc hiện không có bác sĩ hoạt động');
      error.code = 'TRANSFER_INVALID_DESTINATION';
      throw error;
    }

    const today = new Date(todayVN());
    const destinationQueue = await tx.queues.upsert({
      where: { clinic_id_queue_date: { clinic_id: clinicId, queue_date: today } },
      update: {},
      create: { clinic_id: clinicId, queue_date: today },
    });
    if (destinationQueue.status !== 'OPEN') {
      const error = new Error('Phòng khám đích hiện không nhận lượt mới');
      error.code = 'QUEUE_NOT_OPEN';
      throw error;
    }
    if (current.queue_id === destinationQueue.queue_id) {
      const error = new Error('Bệnh nhân đang ở phòng khám đã chọn');
      error.code = 'TRANSFER_INVALID_DESTINATION';
      throw error;
    }
    const duplicate = await tx.queue_entries.findFirst({
      where: {
        patient_id: current.patient_id,
        queue_id: destinationQueue.queue_id,
        status: { in: ['WAITING', 'CALLED', 'IN_SERVICE'] },
      },
      select: { q_entry_id: true },
    });
    if (duplicate) {
      const error = new Error('Bệnh nhân đã có lượt khám đang hoạt động tại phòng khám đích');
      error.code = 'ACTIVE_QUEUE_DUPLICATE';
      throw error;
    }

    const registration = await tx.registrations.create({
      data: {
        patient_id: current.patient_id,
        doctor_id: options[0].doctor_id,
        booked_by: req.user.id,
        note: current.service_requests.registrations.note,
      },
    });
    const serviceRequest = await tx.service_requests.create({
      data: {
        reg_id: registration.reg_id,
        patient_id: current.patient_id,
        service_type_id: options[0].service_type_id,
        category: options[0].category,
        ordered_by: req.user.id,
      },
    });
    const priorReasons = await tx.$queryRaw`
      SELECT new_value->>'priority_reason' AS reason
      FROM audit_logs
      WHERE entity_type = 'queue_entry'
        AND entity_id = ${current.q_entry_id}::uuid
        AND action = 'queue'
        AND new_value ? 'priority_reason'
      ORDER BY created_at DESC
      LIMIT 1`;
    const reason = priorReasons[0]?.reason ||
      await inferAgePriorityReason(tx, current.patient_id) ||
      (current.priority > 0 || options[0].default_priority > 0 ? 'STAFF' : null);
    const priority = reason
      ? Math.max(1, current.priority, options[0].default_priority)
      : Math.max(current.priority, options[0].default_priority);
    const rows = await tx.$queryRaw`
      SELECT fn_check_in(
        ${destinationQueue.queue_id}::uuid,
        ${serviceRequest.service_req_id}::uuid,
        ${priority}::int,
        ${req.user.id}::uuid
      ) AS q_entry_id`;
    const moved = await tx.queue_entries.findUniqueOrThrow({
      where: { q_entry_id: rows[0].q_entry_id },
    });
    if (reason) {
      await tx.audit_logs.create({
        data: {
          action: 'queue',
          entity_type: 'queue_entry',
          entity_id: moved.q_entry_id,
          user_id: req.user.id,
          new_value: { priority_reason: reason },
        },
      });
    }

    const cancelled = await tx.queue_entries.updateMany({
      where: { q_entry_id: current.q_entry_id, status: 'WAITING' },
      data: { status: 'CANCELLED' },
    });
    if (!cancelled.count) {
      const error = new Error('Lượt khám vừa được cập nhật bởi người khác');
      error.code = 'QUEUE_ENTRY_CHANGED';
      throw error;
    }
    await tx.queue_entry_status_histories.create({
      data: {
        q_entry_id: current.q_entry_id,
        from_status: 'WAITING',
        status: 'CANCELLED',
        changed_by: req.user.id,
        note: `Transferred to ${options[0].clinic_name}`,
      },
    });
    await tx.service_requests.update({
      where: { service_req_id: current.service_req_id },
      data: {
        status: 'CANCELLED',
        cancelled_at: new Date(),
        cancelled_by: req.user.id,
        cancellation_reason: `Transferred to ${options[0].clinic_name}`,
        updated_at: new Date(),
      },
    });
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: current.q_entry_id,
        user_id: req.user.id,
        old_value: { queue_id: current.queue_id, ticket_num: current.ticket_num },
        new_value: {
          queue_id: destinationQueue.queue_id,
          ticket_num: moved.ticket_num,
          q_entry_id: moved.q_entry_id,
        },
      },
    });
    return moved;
  });
  if (!entry) return res.status(404).json({ error: 'Không tìm thấy lượt khám' });
  res.json(entry);
});

router.post('/:id/requeue', requirePermission('queue_coord:admin'), async (req, res) => {
  const updated = await prisma.$transaction(async (tx) => {
    const changed = await tx.queue_entries.updateMany({
      where: { q_entry_id: req.params.id, status: 'SKIPPED' },
      data: { status: 'WAITING' },
    });
    if (!changed.count) return null;

    await tx.queue_entry_status_histories.create({
      data: {
        q_entry_id: req.params.id,
        from_status: 'SKIPPED',
        status: 'WAITING',
        changed_by: req.user.id,
      },
    });
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: req.params.id,
        user_id: req.user.id,
        old_value: { status: 'SKIPPED' },
        new_value: { status: 'WAITING' },
      },
    });
    return tx.queue_entries.findUnique({ where: { q_entry_id: req.params.id } });
  });
  if (!updated) return res.status(409).json({ error: 'Chỉ có thể xếp lại lượt đã qua' });
  res.json(updated);
});

router.put('/:id/record', requireRole('doctor'), requirePermission('emr:edit'), async (req, res) => {
  const entry = await prisma.queue_entries.findUnique({
    where: { q_entry_id: req.params.id },
    include: { queues: true, service_requests: { include: { registrations: true } } },
  });
  if (!entry || entry.service_requests.registrations.doctor_id !== req.user.id)
    return res.status(404).json({ error: 'Không tìm thấy lượt khám được phân công cho bác sĩ này' });

  const { chiefComplaint, examinationNote, diagnosisText } = req.body;
  const record = await prisma.medical_records.upsert({
    where: { service_req_id: entry.service_req_id },
    update: {
      chief_complaint: String(chiefComplaint || ''),
      examination_note: String(examinationNote || ''),
      diagnosis_text: String(diagnosisText || ''),
    },
    create: {
      service_req_id: entry.service_req_id,
      patient_id: entry.patient_id,
      category: entry.service_requests.category,
      doctor_id: req.user.id,
      chief_complaint: String(chiefComplaint || ''),
      examination_note: String(examinationNote || ''),
      diagnosis_text: String(diagnosisText || ''),
    },
  });
  await prisma.audit_logs.create({
    data: {
      action: 'update',
      entity_type: 'medical_record',
      entity_id: record.medical_record_id,
      user_id: req.user.id,
      new_value: { record_saved: true, service_req_id: entry.service_req_id },
    },
  });
  res.json(record);
});

router.post('/:id/service-requests', requireRole('doctor'), requirePermission('cls:create'), async (req, res) => {
  const entry = await prisma.queue_entries.findUnique({
    where: { q_entry_id: req.params.id },
    include: { queues: true, service_requests: { include: { registrations: true } } },
  });
  if (!entry || entry.service_requests.registrations.doctor_id !== req.user.id)
    return res.status(404).json({ error: 'Không tìm thấy lượt khám được phân công cho bác sĩ này' });
  const service = await prisma.service_types.findUnique({
    where: { service_type_id: String(req.body?.service_type_id ?? '') },
  });
  if (!service || !['LAB', 'IMAGING'].includes(service.category))
    return res.status(400).json({ error: 'Dịch vụ cận lâm sàng không hợp lệ' });
  const order = await prisma.$transaction(async (tx) => {
    const today = new Date(todayVN());
    const rooms = await tx.$queryRaw`
      SELECT c.clinic_id, c.name AS clinic_name, c.location,
             COALESCE(q.status, 'OPEN') AS queue_status,
             COUNT(qe.q_entry_id) FILTER (
               WHERE qe.status IN ('WAITING', 'CALLED', 'IN_SERVICE')
             )::int AS active_count
      FROM clinics c
      JOIN departments d ON d.dept_id = c.dept_id
      JOIN clinic_service_types cst ON cst.clinic_id = c.clinic_id
      LEFT JOIN queues q
        ON q.clinic_id = c.clinic_id AND q.queue_date = ${today}::date
      LEFT JOIN queue_entries qe ON qe.queue_id = q.queue_id
      WHERE cst.service_type_id = ${service.service_type_id}::uuid
        AND c.clinic_id <> ${entry.queues.clinic_id}::uuid
        AND c.status = 'ACTIVE' AND d.status = 'ACTIVE'
      GROUP BY c.clinic_id, c.name, c.location, q.status
      ORDER BY (COALESCE(q.status, 'OPEN') = 'OPEN') DESC,
               active_count, c.name
      LIMIT 1`;
    if (!rooms.length) {
      const error = new Error('Chưa cấu hình phòng cận lâm sàng đang hoạt động cho dịch vụ này');
      error.code = 'CLS_ROOM_NOT_CONFIGURED';
      throw error;
    }

    const queue = await tx.queues.upsert({
      where: {
        clinic_id_queue_date: { clinic_id: rooms[0].clinic_id, queue_date: today },
      },
      update: {},
      create: { clinic_id: rooms[0].clinic_id, queue_date: today },
    });
    const lockedQueue = await tx.$queryRaw`
      SELECT status FROM queues WHERE queue_id = ${queue.queue_id}::uuid FOR UPDATE`;
    if (!lockedQueue.length || lockedQueue[0].status !== 'OPEN') {
      const error = new Error('Phòng cận lâm sàng hiện không nhận lượt mới');
      error.code = 'QUEUE_NOT_OPEN';
      throw error;
    }

    const created = await tx.service_requests.create({
      data: {
        reg_id: entry.service_requests.reg_id,
        patient_id: entry.patient_id,
        service_type_id: service.service_type_id,
        category: service.category,
        ordered_by: req.user.id,
      },
    });
    const queueRows = await tx.$queryRaw`
      SELECT fn_check_in(
        ${queue.queue_id}::uuid,
        ${created.service_req_id}::uuid,
        ${entry.priority}::int,
        ${req.user.id}::uuid
      ) AS q_entry_id`;
    const queueEntry = await tx.queue_entries.findUniqueOrThrow({
      where: { q_entry_id: queueRows[0].q_entry_id },
      select: { q_entry_id: true, ticket_num: true },
    });
    await tx.audit_logs.create({
      data: {
        action: 'create',
        entity_type: 'service_request',
        entity_id: created.service_req_id,
        user_id: req.user.id,
        new_value: {
          service_type_id: service.service_type_id,
          category: service.category,
          q_entry_id: queueEntry.q_entry_id,
          ticket_num: queueEntry.ticket_num,
          clinic_id: rooms[0].clinic_id,
        },
      },
    });
    return { ...created, ...queueEntry, clinic_name: rooms[0].clinic_name, location: rooms[0].location };
  });
  res.status(201).json({
    id: order.service_req_id,
    service_type_id: service.service_type_id,
    type: service.category,
    name: service.name,
    room: order.clinic_name,
    location: order.location,
    q_entry_id: order.q_entry_id,
    ticket_num: order.ticket_num,
    ordered_at: order.ordered_at,
    status: order.status,
  });
});

router.delete('/orders/:id', requireRole('doctor'), requirePermission('cls:edit'), async (req, res) => {
  const order = await prisma.service_requests.findUnique({
    where: { service_req_id: req.params.id },
    include: { registrations: true },
  });
  if (!order || order.registrations.doctor_id !== req.user.id)
    return res.status(404).json({ error: 'Không tìm thấy chỉ định của bác sĩ này' });
  if (order.status !== 'ORDERED')
    return res.status(409).json({ error: 'Chỉ có thể hủy chỉ định chưa được thực hiện' });
  await prisma.$transaction(async (tx) => {
    const queueEntries = await tx.queue_entries.findMany({
      where: {
        service_req_id: order.service_req_id,
        status: { in: ['WAITING', 'CALLED'] },
      },
      select: { q_entry_id: true, status: true },
    });
    for (const entry of queueEntries) {
      await tx.queue_entries.update({
        where: { q_entry_id: entry.q_entry_id },
        data: { status: 'CANCELLED' },
      });
      await tx.queue_entry_status_histories.create({
        data: {
          q_entry_id: entry.q_entry_id,
          from_status: entry.status,
          status: 'CANCELLED',
          changed_by: req.user.id,
          note: 'Chỉ định cận lâm sàng đã bị hủy',
        },
      });
    }
    await tx.service_requests.update({
      where: { service_req_id: order.service_req_id },
      data: {
        status: 'CANCELLED',
        cancelled_at: new Date(),
        cancelled_by: req.user.id,
        cancellation_reason: 'Hủy theo yêu cầu bác sĩ',
      },
    });
    for (const entry of queueEntries) {
      await tx.audit_logs.create({
        data: {
          action: 'queue',
          entity_type: 'queue_entry',
          entity_id: entry.q_entry_id,
          user_id: req.user.id,
          old_value: { status: entry.status },
          new_value: { status: 'CANCELLED', reason: 'service_request_cancelled' },
        },
      });
    }
    await tx.audit_logs.create({
      data: {
        action: 'update',
        entity_type: 'service_request',
        entity_id: order.service_req_id,
        user_id: req.user.id,
        old_value: { status: order.status },
        new_value: { status: 'CANCELLED' },
      },
    });
  });
  res.status(204).end();
});

router.post('/:id/wait-for-results', requireRole('doctor'), requirePermission('cls:edit'), async (req, res) => {
  const entry = await prisma.queue_entries.findUnique({
    where: { q_entry_id: req.params.id },
    include: { service_requests: { include: { registrations: true } } },
  });
  if (!entry || entry.service_requests.registrations.doctor_id !== req.user.id)
    return res.status(404).json({ error: 'Không tìm thấy lượt khám được phân công cho bác sĩ này' });
  if (!['CALLED', 'IN_SERVICE'].includes(entry.status))
    return res.status(409).json({ error: 'Lượt khám không ở trạng thái có thể kết thúc khám' });
  const pending = await prisma.service_requests.count({
    where: {
      reg_id: entry.service_requests.reg_id,
      category: { in: ['LAB', 'IMAGING'] },
      status: { notIn: ['COMPLETED', 'CANCELLED'] },
    },
  });
  if (!pending)
    return res.status(409).json({ error: 'Không có chỉ định cận lâm sàng đang chờ kết quả' });

  await prisma.$transaction(async (tx) => {
    await tx.service_requests.updateMany({
      where: {
        reg_id: entry.service_requests.reg_id,
        category: { in: ['LAB', 'IMAGING'] },
        status: 'ORDERED',
      },
      data: { status: 'IN_PROGRESS', updated_at: new Date() },
    });
    const completedAt = new Date();
    const completed = await tx.queue_entries.updateMany({
      where: { q_entry_id: entry.q_entry_id, status: entry.status },
      data: {
        status: 'COMPLETED',
        completed_at: completedAt,
        updated_at: completedAt,
        ...(!entry.started_at && { started_at: completedAt }),
      },
    });
    if (!completed.count) {
      const error = new Error('Lượt khám vừa được cập nhật bởi người khác');
      error.code = 'QUEUE_ENTRY_CHANGED';
      throw error;
    }
    await tx.service_requests.update({
      where: { service_req_id: entry.service_req_id },
      data: { status: 'COMPLETED', updated_at: new Date() },
    });
    await tx.queue_entry_status_histories.create({
      data: {
        q_entry_id: entry.q_entry_id,
        from_status: entry.status,
        status: 'COMPLETED',
        changed_by: req.user.id,
        note: 'Doctor visit ended; waiting for clinical results',
      },
    });
    await tx.$executeRaw`
      INSERT INTO queue_entry_clinical_states (q_entry_id, state, updated_by)
      VALUES (${entry.q_entry_id}::uuid, 'WAITING_FOR_CLS', ${req.user.id}::uuid)
      ON CONFLICT (q_entry_id) DO UPDATE
      SET state = 'WAITING_FOR_CLS', updated_by = EXCLUDED.updated_by, updated_at = now()`;
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: entry.q_entry_id,
        user_id: req.user.id,
        old_value: { status: entry.status },
        new_value: { status: 'COMPLETED', clinical_state: 'WAITING_FOR_CLS' },
      },
    });
  });
  res.json({ q_entry_id: entry.q_entry_id, state: 'WAITING_FOR_CLS' });
});

router.put('/orders/:id/result', requirePermission('cls:edit'), async (req, res) => {
  const summary = String(req.body?.result_summary ?? '').trim();
  const detail = req.body?.result_detail;
  if (!summary || summary.length > 2000 ||
      (detail != null && typeof detail !== 'string' && typeof detail !== 'object'))
    return res.status(400).json({ error: 'Tóm tắt hoặc nội dung kết quả không hợp lệ' });
  const order = await prisma.service_requests.findUnique({
    where: { service_req_id: req.params.id },
    include: { registrations: true },
  });
  if (!order || !['LAB', 'IMAGING'].includes(order.category))
    return res.status(404).json({ error: 'Không tìm thấy chỉ định cận lâm sàng' });
  if (req.user.role === 'doctor' && order.registrations.doctor_id !== req.user.id)
    return res.status(403).json({ error: 'Bác sĩ không phụ trách chỉ định này' });
  if (order.status === 'CANCELLED')
    return res.status(409).json({ error: 'Chỉ định đã bị hủy' });

  const result = await prisma.$transaction(async (tx) => {
    const waitingVisits = await tx.$queryRaw`
      SELECT qe.q_entry_id
      FROM queue_entries qe
      JOIN service_requests sr ON sr.service_req_id = qe.service_req_id
      JOIN queue_entry_clinical_states qecs ON qecs.q_entry_id = qe.q_entry_id
      WHERE sr.reg_id = ${order.reg_id}::uuid
        AND qe.patient_id = ${order.patient_id}::uuid
        AND qe.status = 'COMPLETED'
      ORDER BY qe.completed_at DESC
      LIMIT 1
      FOR UPDATE OF qe`;
    const saved = await tx.lab_results.upsert({
      where: { service_req_id: order.service_req_id },
      update: {
        performed_by: req.user.id,
        result_summary: summary,
        result_detail: detail == null ? undefined : typeof detail === 'string' ? { text: detail } : detail,
        result_at: new Date(),
      },
      create: {
        service_req_id: order.service_req_id,
        patient_id: order.patient_id,
        category: order.category,
        performed_by: req.user.id,
        result_summary: summary,
        result_detail: detail == null ? undefined : typeof detail === 'string' ? { text: detail } : detail,
        result_at: new Date(),
      },
    });
    await tx.service_requests.update({
      where: { service_req_id: order.service_req_id },
      data: { status: 'COMPLETED', updated_at: new Date() },
    });
    const clsEntries = await tx.queue_entries.findMany({
      where: {
        service_req_id: order.service_req_id,
        status: { in: ['WAITING', 'CALLED', 'IN_SERVICE'] },
      },
      select: { q_entry_id: true, status: true },
    });
    const completedAt = new Date();
    for (const entry of clsEntries) {
      await tx.queue_entries.update({
        where: { q_entry_id: entry.q_entry_id },
        data: {
          status: 'COMPLETED',
          started_at: entry.status === 'IN_SERVICE' ? undefined : completedAt,
          completed_at: completedAt,
        },
      });
      await tx.queue_entry_status_histories.create({
        data: {
          q_entry_id: entry.q_entry_id,
          from_status: entry.status,
          status: 'COMPLETED',
          changed_by: req.user.id,
          note: 'Đã lưu kết quả cận lâm sàng',
        },
      });
      await tx.audit_logs.create({
        data: {
          action: 'queue',
          entity_type: 'queue_entry',
          entity_id: entry.q_entry_id,
          user_id: req.user.id,
          old_value: { status: entry.status },
          new_value: { status: 'COMPLETED', reason: 'lab_result_saved' },
        },
      });
    }
    await tx.audit_logs.create({
      data: {
        action: 'update',
        entity_type: 'lab_result',
        entity_id: saved.lab_result_id,
        user_id: req.user.id,
        new_value: { service_req_id: order.service_req_id, result_saved: true },
      },
    });

    const pending = await tx.service_requests.count({
      where: {
        reg_id: order.reg_id,
        category: { in: ['LAB', 'IMAGING'] },
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
      },
    });
    if (pending) return { result: saved, followUp: null };

    if (!waitingVisits.length) return { result: saved, followUp: null };

    const previousVisit = await tx.queue_entries.findUniqueOrThrow({
      where: { q_entry_id: waitingVisits[0].q_entry_id },
      include: {
        queues: true,
        service_requests: {
          include: {
            registrations: true,
            medical_records: true,
          },
        },
      },
    });
    const clinicQueue = await tx.queues.upsert({
      where: {
        clinic_id_queue_date: {
          clinic_id: previousVisit.queues.clinic_id,
          queue_date: new Date(todayVN()),
        },
      },
      update: {},
      create: {
        clinic_id: previousVisit.queues.clinic_id,
        queue_date: new Date(todayVN()),
      },
    });
    const followUpRequest = await tx.service_requests.create({
      data: {
        reg_id: previousVisit.service_requests.reg_id,
        patient_id: previousVisit.patient_id,
        service_type_id: previousVisit.service_requests.service_type_id,
        category: previousVisit.service_requests.category,
        ordered_by: previousVisit.service_requests.registrations.doctor_id,
      },
    });
    const previousRecord = previousVisit.service_requests.medical_records;
    if (previousRecord) {
      await tx.medical_records.create({
        data: {
          service_req_id: followUpRequest.service_req_id,
          patient_id: previousVisit.patient_id,
          category: previousVisit.service_requests.category,
          doctor_id: previousRecord.doctor_id,
          chief_complaint: previousRecord.chief_complaint,
          examination_note: previousRecord.examination_note,
          diagnosis_text: previousRecord.diagnosis_text,
        },
      });
    }
    const rows = await tx.$queryRaw`
      SELECT fn_check_in(
        ${clinicQueue.queue_id}::uuid,
        ${followUpRequest.service_req_id}::uuid,
        ${previousVisit.priority}::int,
        ${req.user.id}::uuid
      ) AS q_entry_id`;
    const followUp = await tx.queue_entries.findUniqueOrThrow({
      where: { q_entry_id: rows[0].q_entry_id },
      select: { q_entry_id: true, ticket_num: true },
    });
    await tx.$executeRaw`
      DELETE FROM queue_entry_clinical_states
      WHERE q_entry_id = ${previousVisit.q_entry_id}::uuid`;
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: followUp.q_entry_id,
        user_id: req.user.id,
        old_value: { previous_q_entry_id: previousVisit.q_entry_id },
        new_value: {
          status: 'WAITING',
          reason: 'Clinical results ready',
          ticket_num: followUp.ticket_num,
        },
      },
    });
    return { result: saved, followUp };
  });
  res.json({
    ...result.result,
    follow_up_entry: result.followUp,
  });
});

router.post('/:id/recall', requireRole('doctor'), requirePermission('queue_board:edit'), async (req, res) => {
  const entry = await prisma.queue_entries.findUnique({
    where: { q_entry_id: req.params.id },
    include: { service_requests: { include: { registrations: true } } },
  });
  if (!entry || entry.service_requests.registrations.doctor_id !== req.user.id)
    return res.status(404).json({ error: 'Không tìm thấy lượt khám được phân công cho bác sĩ này' });
  if (entry.status !== 'IN_SERVICE')
    return res.status(409).json({ error: 'Lượt khám không ở trạng thái chờ kết quả cận lâm sàng' });
  const [clinicalState] = await prisma.$queryRaw`
    SELECT state FROM queue_entry_clinical_states WHERE q_entry_id = ${entry.q_entry_id}::uuid`;
  if (clinicalState?.state !== 'WAITING_FOR_CLS')
    return res.status(409).json({ error: 'Lượt khám chưa được chuyển sang chờ kết quả cận lâm sàng' });
  const pending = await prisma.service_requests.count({
    where: {
      reg_id: entry.service_requests.reg_id,
      category: { in: ['LAB', 'IMAGING'] },
      status: { notIn: ['COMPLETED', 'CANCELLED'] },
    },
  });
  if (pending)
    return res.status(409).json({ error: 'Còn chỉ định cận lâm sàng chưa có kết quả' });

  const recalled = await prisma.$transaction(async (tx) => {
    const changed = await tx.queue_entries.updateMany({
      where: { q_entry_id: entry.q_entry_id, status: 'IN_SERVICE' },
      data: { status: 'CALLED', called_at: new Date() },
    });
    if (!changed.count) return null;
    await tx.$executeRaw`
      DELETE FROM queue_entry_clinical_states WHERE q_entry_id = ${entry.q_entry_id}::uuid`;
    await tx.queue_entry_status_histories.create({
      data: {
        q_entry_id: entry.q_entry_id,
        from_status: 'IN_SERVICE',
        status: 'CALLED',
        changed_by: req.user.id,
      },
    });
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: entry.q_entry_id,
        user_id: req.user.id,
        old_value: { status: 'IN_SERVICE' },
        new_value: { status: 'CALLED', reason: 'CLS results ready' },
      },
    });
    return tx.queue_entries.findUnique({ where: { q_entry_id: entry.q_entry_id } });
  });
  if (!recalled) return res.status(409).json({ error: 'Lượt khám vừa được cập nhật bởi người khác' });
  res.json(recalled);
});

// Mỗi hành động: từ trạng thái nào -> sang trạng thái nào
const ACTIONS = {
  start: {
    from: ['CALLED'],
    to: 'IN_SERVICE',
    col: 'started_at',
    srStatus: 'IN_PROGRESS',
  },
  complete: {
    from: ['CALLED', 'IN_SERVICE'],
    to: 'COMPLETED',
    col: 'completed_at',
    startIfMissing: true,
    srStatus: 'COMPLETED',
  },
  skip: { from: ['CALLED'], to: 'SKIPPED' },
  cancel: { from: ['WAITING', 'CALLED'], to: 'CANCELLED' },
};

router.post('/:id/:action', async (req, res, next) => {
  const a = ACTIONS[req.params.action];
  if (!a) return res.status(404).json({ error: 'Hành động không hợp lệ' });

  const permission = req.user.role === 'doctor' && ['start', 'complete'].includes(req.params.action)
    ? 'emr:edit'
    : 'queue_board:edit';
  return requirePermission(permission)(req, res, next);
}, async (req, res) => {
  const a = ACTIONS[req.params.action];
  const id = req.params.id;
  const userId = req.user.id;

  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.queue_entries.findFirst({
      where: { q_entry_id: id, status: { in: a.from } },
      include: { service_requests: { include: { registrations: true } } },
    });
    if (!current) {
      const e = new Error('not allowed');
      e.code = 'P2025';
      throw e;
    }
    if (
      req.user.role === 'doctor' &&
      current.service_requests.registrations.doctor_id !== userId
    ) {
      const e = new Error('Lượt khám không được phân công cho bác sĩ này');
      e.code = 'P2025';
      throw e;
    }

    const entry = await tx.queue_entries.update({
      where: { q_entry_id: id },
      data: {
        status: a.to,
        ...(a.col && { [a.col]: new Date() }),
        ...(a.startIfMissing && !current.started_at && { started_at: new Date() }),
      },
    });

    await tx.queue_entry_status_histories.create({
      data: {
        q_entry_id: id,
        from_status: current.status,
        status: a.to,
        changed_by: userId,
      },
    });
    await tx.audit_logs.create({
      data: {
        action: 'queue',
        entity_type: 'queue_entry',
        entity_id: id,
        user_id: userId,
        old_value: { status: current.status },
        new_value: { status: a.to },
      },
    });

    if (a.srStatus) {
      await tx.service_requests.update({
        where: { service_req_id: current.service_req_id },
        data: { status: a.srStatus },
      });
    }
    return entry;
  });

  res.json(updated);
});

module.exports = router;
