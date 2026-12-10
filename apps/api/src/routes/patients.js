const router = require('express').Router();
const prisma = require('../prisma');
const {
  STAFF_ROLES,
  requireRole,
  requirePatientAccess,
} = require('../middlewares/auth');
const { inferAgePriorityReason } = require('../queuePriority');

router.get('/', requireRole(...STAFF_ROLES), async (req, res) => {
  const rows = await prisma.$queryRaw`
    SELECT p.patient_id, p.code, p.insurance_num,
           u.full_name, u.dob, u.gender, u.phone_num
    FROM patients p
    JOIN users u ON u.user_id = p.patient_id
    ORDER BY u.full_name`;
  res.json(rows);
});

router.get('/:id/appointments', requirePatientAccess(), async (req, res) => {
  const rows = await prisma.$queryRaw`
    SELECT a.apm_id, a.doctor_id, a.scheduled_at, a.status, a.note,
           u.full_name AS doctor_name, d.specialization, dep.name AS department_name,
           c.name AS clinic_name,
           c.location
    FROM appointments a
    JOIN doctors d ON d.doctor_id = a.doctor_id
    JOIN users u   ON u.user_id = d.doctor_id
    JOIN clinics c ON c.clinic_id = d.clinic_id
    JOIN departments dep ON dep.dept_id = c.dept_id
    WHERE a.patient_id = ${req.params.id}::uuid
    ORDER BY a.scheduled_at DESC`;
  res.json(rows);
});

router.get('/:id/visits', requirePatientAccess(), async (req, res) => {
  const rows = await prisma.$queryRaw`
    SELECT r.reg_id, r.registered_at, r.note AS intake_note,
           sr.service_req_id, sr.category, st.name AS service_name,
           d.doctor_id, du.full_name AS doctor_name, d.specialization,
           c.name AS clinic_name,
           mr.chief_complaint, mr.examination_note, mr.diagnosis_text,
           lr.result_summary, lr.result_detail, lr.result_at
    FROM registrations r
    JOIN service_requests sr ON sr.reg_id = r.reg_id
    JOIN service_types st ON st.service_type_id = sr.service_type_id
    JOIN doctors d ON d.doctor_id = r.doctor_id
    JOIN users du ON du.user_id = d.doctor_id
    JOIN clinics c ON c.clinic_id = d.clinic_id
    LEFT JOIN medical_records mr ON mr.service_req_id = sr.service_req_id
    LEFT JOIN lab_results lr ON lr.service_req_id = sr.service_req_id
    WHERE sr.patient_id = ${req.params.id}::uuid
      AND (
        sr.status = 'COMPLETED'
        OR EXISTS (
          SELECT 1 FROM queue_entries qe
          WHERE qe.service_req_id = sr.service_req_id
            AND qe.status = 'COMPLETED'
        )
        OR lr.result_at IS NOT NULL
      )
    ORDER BY r.registered_at DESC, sr.ordered_at`;

  const visits = new Map();
  for (const row of rows) {
    let visit = visits.get(row.reg_id);
    if (!visit) {
      visit = {
        id: row.reg_id,
        visit_at: row.registered_at,
        intake_note: row.intake_note,
        doctor_id: row.doctor_id,
        doctor_name: row.doctor_name,
        specialization: row.specialization,
        clinic_name: row.clinic_name,
        chief_complaint: row.chief_complaint,
        examination_note: row.examination_note,
        diagnosis_text: row.diagnosis_text,
        services: [],
        results: [],
      };
      visits.set(row.reg_id, visit);
    }

    visit.chief_complaint ||= row.chief_complaint;
    visit.examination_note ||= row.examination_note;
    visit.diagnosis_text ||= row.diagnosis_text;
    if (!visit.services.includes(row.service_name))
      visit.services.push(row.service_name);
    if (row.result_summary || row.result_detail != null || row.result_at) {
      visit.results.push({
        id: row.service_req_id,
        service_name: row.service_name,
        category: row.category,
        summary: row.result_summary,
        detail: row.result_detail,
        result_at: row.result_at,
      });
    }
  }
  res.json(Array.from(visits.values()));
});

router.post('/:id/tickets', requirePatientAccess(), async (req, res) => {
  const clinicId = req.body?.clinic_id;
  const serviceTypeId = req.body?.service_type_id;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (typeof clinicId !== 'string' || !uuid.test(clinicId) ||
      typeof serviceTypeId !== 'string' || !uuid.test(serviceTypeId))
    return res.status(400).json({ error: 'Phòng khám hoặc dịch vụ không hợp lệ' });

  const options = await prisma.$queryRaw`
    SELECT st.service_type_id, st.category, st.default_priority,
           doc.doctor_id
    FROM clinics c
    JOIN clinic_service_types cst ON cst.clinic_id = c.clinic_id
    JOIN service_types st ON st.service_type_id = cst.service_type_id
    JOIN doctors doc ON doc.clinic_id = c.clinic_id
    JOIN users u ON u.user_id = doc.doctor_id
    JOIN departments d ON d.dept_id = c.dept_id
    WHERE c.clinic_id = ${clinicId}::uuid
      AND st.service_type_id = ${serviceTypeId}::uuid
      AND c.status = 'ACTIVE'
      AND d.status = 'ACTIVE'
      AND u.status = 'ACTIVE'
    ORDER BY doc.doctor_id
    LIMIT 1`;
  if (!options.length)
    return res.status(400).json({ error: 'Phòng khám không nhận dịch vụ này hoặc hiện không có bác sĩ hoạt động' });

  const queueDate = new Date(new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date()));

  const entry = await prisma.$transaction(async (tx) => {
    const queue = await tx.queues.upsert({
      where: {
        clinic_id_queue_date: { clinic_id: clinicId, queue_date: queueDate },
      },
      update: {},
      create: { clinic_id: clinicId, queue_date: queueDate },
    });
    if (queue.status !== 'OPEN') {
      const error = new Error('Phòng khám hiện không nhận lượt mới');
      error.code = 'QUEUE_NOT_OPEN';
      throw error;
    }

    await tx.$queryRaw`
      SELECT queue_id FROM queues
      WHERE queue_id = ${queue.queue_id}::uuid
      FOR UPDATE`;
    const existingEntry = await tx.queue_entries.findFirst({
      where: {
        queue_id: queue.queue_id,
        patient_id: req.params.id,
      },
      select: { q_entry_id: true },
    });
    if (existingEntry) {
      const error = new Error('Bạn đã đăng ký số tại phòng khám này trong hôm nay');
      error.code = 'ACTIVE_QUEUE_DUPLICATE';
      throw error;
    }

    const registration = await tx.registrations.create({
      data: {
        patient_id: req.params.id,
        doctor_id: options[0].doctor_id,
        booked_by: req.user.id,
      },
    });
    const serviceRequest = await tx.service_requests.create({
      data: {
        reg_id: registration.reg_id,
        patient_id: req.params.id,
        service_type_id: options[0].service_type_id,
        category: options[0].category,
        ordered_by: req.user.id,
      },
    });
    const agePriorityReason = await inferAgePriorityReason(tx, req.params.id);
    const priorityReason = agePriorityReason ||
      (options[0].default_priority > 0 ? 'STAFF' : null);
    const priority = priorityReason
      ? Math.max(1, options[0].default_priority)
      : options[0].default_priority;
    const rows = await tx.$queryRaw`
      SELECT fn_check_in(
        ${queue.queue_id}::uuid,
        ${serviceRequest.service_req_id}::uuid,
        ${priority}::int,
        ${req.user.id}::uuid
      ) AS q_entry_id`;
    if (priorityReason) {
      await tx.audit_logs.create({
        data: {
          action: 'queue',
          entity_type: 'queue_entry',
          entity_id: rows[0].q_entry_id,
          user_id: req.user.id,
          new_value: { priority_reason: priorityReason },
        },
      });
    }
    return tx.queue_entries.findUnique({
      where: { q_entry_id: rows[0].q_entry_id },
    });
  });

  res.status(201).json(entry);
});

router.post('/:id/appointments', requirePatientAccess(), async (req, res) => {
  const { doctor_id, scheduled_at, note } = req.body;
  const date = new Date(scheduled_at);
  if (!doctor_id || !scheduled_at || Number.isNaN(date.getTime()))
    return res.status(400).json({ error: 'Bác sĩ và thời gian khám không hợp lệ' });

  const appt = await prisma.appointments.create({
    data: {
      patient_id: req.params.id,
      doctor_id,
      booked_by: req.user.id, // lấy từ token, không tin body
      scheduled_at: date,
      note,
    },
  });
  res.status(201).json(appt);
});

router.patch(
  '/:id/appointments/:appointmentId',
  requirePatientAccess(),
  async (req, res) => {
    const { status, scheduled_at } = req.body;
    const data = {};
    if (status === 'CANCELLED') data.status = 'CANCELLED';
    else if (scheduled_at) {
      const date = new Date(scheduled_at);
      if (Number.isNaN(date.getTime()))
        return res.status(400).json({ error: 'Thời gian khám không hợp lệ' });
      data.scheduled_at = date;
    } else {
      return res.status(400).json({ error: 'Không có thông tin cần cập nhật' });
    }

    const updated = await prisma.appointments.updateMany({
      where: {
        apm_id: req.params.appointmentId,
        patient_id: req.params.id,
        status: 'SCHEDULED',
      },
      data,
    });
    if (!updated.count)
      return res.status(404).json({ error: 'Không tìm thấy lịch hẹn đang hoạt động' });

    const appointment = await prisma.appointments.findUnique({
      where: { apm_id: req.params.appointmentId },
    });
    res.json(appointment);
  },
);

router.delete(
  '/:id/tickets/:ticketId',
  requirePatientAccess(),
  async (req, res) => {
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.queue_entries.findFirst({
        where: {
          q_entry_id: req.params.ticketId,
          patient_id: req.params.id,
          status: { in: ['WAITING', 'CALLED'] },
        },
        include: {
          service_requests: {
            include: { registrations: true },
          },
        },
      });
      if (!current) return false;
      if (
        current.service_requests.category !== 'CONSULTATION' ||
        current.service_requests.ordered_by !== current.service_requests.registrations.booked_by
      ) return 'DOCTOR_ORDER';

      const changed = await tx.queue_entries.updateMany({
        where: {
          q_entry_id: current.q_entry_id,
          status: current.status,
        },
        data: { status: 'CANCELLED' },
      });
      if (!changed.count) return false;
      await tx.queue_entry_status_histories.create({
        data: {
          q_entry_id: current.q_entry_id,
          from_status: current.status,
          status: 'CANCELLED',
          changed_by: req.user.id,
        },
      });
      return 'CANCELLED';
    });

    if (result === 'DOCTOR_ORDER')
      return res.status(403).json({ error: 'Không thể hủy lượt do bác sĩ chỉ định' });
    if (result !== 'CANCELLED')
      return res.status(409).json({ error: 'Lượt khám không còn có thể hủy' });
    res.status(204).end();
  },
);

router.get('/:id/tickets', requirePatientAccess(), async (req, res) => {
  const queueDate = new Date(new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date()));
  const rows = await prisma.$queryRaw`
    SELECT qe.q_entry_id, qe.ticket_num, qe.status, sr.reg_id, sr.category,
           priority_log.reason AS priority_reason,
           c.name AS clinic_name, c.location,
           st.name AS service_name, st.estimated_duration_time,
           qe.started_at, qe.completed_at,
           (
             qe.status IN ('WAITING', 'CALLED')
             AND sr.category = 'CONSULTATION'
             AND sr.ordered_by = r.booked_by
           ) AS can_cancel,
           (SELECT COUNT(*)::int FROM queue_entries o
             WHERE o.queue_id = qe.queue_id AND o.status = 'WAITING'
               AND qe.status = 'WAITING'
               AND (o.priority > qe.priority
                    OR (o.priority = qe.priority AND o.check_in_at < qe.check_in_at))
           ) AS people_ahead
    FROM queue_entries qe
    JOIN queues q            ON q.queue_id = qe.queue_id
    JOIN clinics c           ON c.clinic_id = q.clinic_id
    JOIN service_requests sr ON sr.service_req_id = qe.service_req_id
    JOIN registrations r     ON r.reg_id = sr.reg_id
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
    WHERE qe.patient_id = ${req.params.id}::uuid
      AND (
        qe.status IN ('WAITING','CALLED','IN_SERVICE')
        OR EXISTS (
          SELECT 1 FROM queue_entry_clinical_states qecs
          WHERE qecs.q_entry_id = qe.q_entry_id
            AND qecs.state = 'WAITING_FOR_CLS'
        )
        OR (
          qe.status = 'COMPLETED'
          AND q.queue_date = ${queueDate}::date
          AND EXISTS (
            SELECT 1
            FROM queue_entries active_qe
            JOIN service_requests active_sr ON active_sr.service_req_id = active_qe.service_req_id
            WHERE active_sr.reg_id = sr.reg_id
              AND active_qe.status IN ('WAITING', 'CALLED', 'IN_SERVICE')
          )
        )
      )`;

  const flowByRegistration = new Map();
  for (const regId of new Set(rows.map((row) => row.reg_id))) {
    const flowRows = await prisma.$queryRaw`
      SELECT sr.service_req_id, sr.category, sr.status AS service_status,
             sr.ordered_at, st.name AS service_name,
             qe.q_entry_id, qe.ticket_num, qe.status AS queue_status,
             c.name AS room_name, c.location AS room_location,
             qe.check_in_at, qe.called_at, qe.started_at, qe.completed_at,
             lr.result_at
      FROM service_requests sr
      JOIN service_types st ON st.service_type_id = sr.service_type_id
      LEFT JOIN queue_entries qe ON qe.service_req_id = sr.service_req_id
      LEFT JOIN queues q ON q.queue_id = qe.queue_id
      LEFT JOIN clinics c ON c.clinic_id = q.clinic_id
      LEFT JOIN lab_results lr ON lr.service_req_id = sr.service_req_id
      WHERE sr.reg_id = ${regId}::uuid
        AND sr.status <> 'CANCELLED'
      ORDER BY sr.ordered_at, qe.check_in_at NULLS FIRST, qe.created_at`;

    let clinicalCount = 0;
    const flow = flowRows.map((step) => {
      const isClinical = !['LAB', 'IMAGING'].includes(step.category);
      if (isClinical) clinicalCount += 1;
      const status = step.queue_status === 'IN_SERVICE'
        ? 'IN_PROGRESS'
        : step.queue_status === 'CALLED'
          ? 'CALLED'
          : step.queue_status === 'WAITING'
            ? 'WAITING'
            : step.queue_status === 'SKIPPED'
              ? 'SKIPPED'
              : step.queue_status === 'CANCELLED' || step.service_status === 'CANCELLED'
                ? 'CANCELLED'
                : step.queue_status === 'COMPLETED' || step.service_status === 'COMPLETED'
                  ? 'COMPLETED'
                  : step.service_status === 'IN_PROGRESS'
                    ? 'IN_PROGRESS'
                    : 'WAITING';
      return {
        id: step.q_entry_id || step.service_req_id,
        label: isClinical
          ? clinicalCount === 1 ? 'Khám lâm sàng' : 'Khám lại'
          : step.service_name,
        type: isClinical ? 'CLINICAL' : 'CLS',
        status,
        ticket_num: step.ticket_num,
        room_name: step.room_name,
        room_location: step.room_location,
        ordered_at: step.ordered_at,
        started_at: step.started_at,
        completed_at: step.completed_at,
        result_at: step.result_at,
      };
    });
    flowByRegistration.set(regId, flow);
  }

  res.json(rows.map((row) => ({
    ...row,
    estimated_wait_minutes: row.people_ahead * row.estimated_duration_time,
    flow: flowByRegistration.get(row.reg_id) || [],
  })));
});

module.exports = router;