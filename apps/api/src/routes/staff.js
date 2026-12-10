const router = require('express').Router();
const crypto = require('node:crypto');
const prisma = require('../prisma');
const { STAFF_ROLES, requireRole, requirePermission } = require('../middlewares/auth');
const {
  deliverNotification,
  isNotificationConfigured,
} = require('../services/notificationProvider');

const todayVN = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(),
  );

router.get('/workspace', requireRole(...STAFF_ROLES), requirePermission('queue_board:view'), async (req, res) => {
  const clinics = await prisma.$queryRaw`
    SELECT c.clinic_id, c.code, c.name, c.location, c.status,
           d.name AS department_name,
           COALESCE(string_agg(DISTINCT du.full_name, ', '), 'Chưa phân công') AS doctor_names
    FROM clinics c
    JOIN departments d ON d.dept_id = c.dept_id
    LEFT JOIN doctors doc ON doc.clinic_id = c.clinic_id
    LEFT JOIN users du ON du.user_id = doc.doctor_id AND du.status = 'ACTIVE'
    WHERE c.status = 'ACTIVE'
    GROUP BY c.clinic_id, c.code, c.name, c.location, c.status, d.name
    ORDER BY c.name`;

  const queueDate = new Date(todayVN());
  const queues = await Promise.all(
    clinics.map((clinic) =>
      prisma.queues.upsert({
        where: {
          clinic_id_queue_date: { clinic_id: clinic.clinic_id, queue_date: queueDate },
        },
        update: {},
        create: { clinic_id: clinic.clinic_id, queue_date: queueDate },
      }),
    ),
  );
  const queueByClinic = new Map(queues.map((queue) => [queue.clinic_id, queue]));

  const entries = await prisma.$queryRaw`
    SELECT q.clinic_id, q.queue_id, q.status AS queue_status,
           qe.q_entry_id, qe.ticket_num, qe.display_name, qe.priority,
           priority_log.reason AS priority_reason,
           qe.status AS entry_status, qe.check_in_at, qe.called_at,
           qe.started_at, qe.completed_at, p.code AS patient_code,
           pu.dob, pu.gender, p.insurance_num, pu.phone_num,
           r.note AS intake_note, mr.chief_complaint, mr.examination_note,
           mr.diagnosis_text,
           qecs.state AS clinical_state,
           COALESCE((
             SELECT json_agg(json_build_object(
               'id', sr_cls.service_req_id,
               'serviceTypeId', sr_cls.service_type_id,
               'type', sr_cls.category,
               'name', st_cls.name,
               'startAt', floor(extract(epoch FROM sr_cls.ordered_at) * 1000),
               'readyAt', COALESCE(floor(extract(epoch FROM lr.result_at) * 1000), 0),
               'resultSummary', lr.result_summary,
               'resultDetail', lr.result_detail,
               'status', sr_cls.status,
               'ticketNum', cls_queue.ticket_num,
               'room', COALESCE(cls_room.name, 'Địa điểm chưa cấu hình'),
               'location', cls_room.location
             ) ORDER BY sr_cls.ordered_at)
             FROM service_requests sr_cls
             JOIN service_types st_cls ON st_cls.service_type_id = sr_cls.service_type_id
             LEFT JOIN lab_results lr ON lr.service_req_id = sr_cls.service_req_id
             LEFT JOIN LATERAL (
               SELECT qe.ticket_num, q.clinic_id
               FROM queue_entries qe
               JOIN queues q ON q.queue_id = qe.queue_id
               WHERE qe.service_req_id = sr_cls.service_req_id
               ORDER BY qe.created_at DESC
               LIMIT 1
             ) cls_queue ON true
             LEFT JOIN clinics cls_room ON cls_room.clinic_id = cls_queue.clinic_id
             WHERE sr_cls.reg_id = r.reg_id
               AND sr_cls.category IN ('LAB', 'IMAGING')
               AND sr_cls.status <> 'CANCELLED'
           ), '[]'::json) AS orders
    FROM queues q
    JOIN queue_entries qe ON qe.queue_id = q.queue_id
    JOIN service_requests sr ON sr.service_req_id = qe.service_req_id
    JOIN registrations r ON r.reg_id = sr.reg_id
    LEFT JOIN patients p ON p.patient_id = qe.patient_id
    LEFT JOIN users pu ON pu.user_id = qe.patient_id
    LEFT JOIN medical_records mr ON mr.service_req_id = sr.service_req_id
    LEFT JOIN queue_entry_clinical_states qecs ON qecs.q_entry_id = qe.q_entry_id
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
    WHERE q.queue_date = ${queueDate}::date
      AND qe.status <> 'CANCELLED'
    ORDER BY q.clinic_id, qe.priority DESC, qe.check_in_at`;

  const clinicsById = new Map(
    clinics.map((clinic) => [
      clinic.clinic_id,
      {
        id: clinic.clinic_id,
        queueId: queueByClinic.get(clinic.clinic_id)?.queue_id,
        name: clinic.name,
        title: clinic.name,
        short: clinic.code,
        specialty: /tim mạch/i.test(clinic.department_name) ? 'Tim mạch' : 'Tổng quát',
        doctor: clinic.doctor_names,
        closed: queueByClinic.get(clinic.clinic_id)?.status === 'CLOSED',
        paused: queueByClinic.get(clinic.clinic_id)?.status === 'PAUSED',
        patients: [],
      },
    ]),
  );

  for (const entry of entries) {
    const room = clinicsById.get(entry.clinic_id);
    if (!room) continue;
    const ticket = String(entry.ticket_num).match(/(\d+)$/);
    const order = ticket ? Number(ticket[1]) : 0;
    let state = {
      WAITING: 'waiting',
      CALLED: 'called',
      IN_SERVICE: 'inroom',
      COMPLETED: 'done',
      SKIPPED: 'skipped',
    }[entry.entry_status] || 'waiting';
    if (
      ['IN_SERVICE', 'COMPLETED'].includes(entry.entry_status) &&
      entry.clinical_state === 'WAITING_FOR_CLS'
    ) state = 'lab';
    const toTime = (date) =>
      date
        ? new Intl.DateTimeFormat('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Asia/Ho_Chi_Minh',
          }).format(date)
        : undefined;
    const patient = {
      id: entry.q_entry_id,
      order,
      name: entry.display_name,
      birthYear: entry.dob ? new Date(entry.dob).getUTCFullYear() : 0,
      priority: entry.priority > 0,
      priorityReason: entry.priority_reason || (entry.priority > 0 ? 'STAFF' : undefined),
      status: state,
      checkInAt: entry.check_in_at?.getTime(),
      checkIn: toTime(entry.check_in_at),
      calledAt: entry.called_at?.getTime(),
      startedAt: entry.started_at?.getTime(),
      examDurationSeconds: entry.started_at && entry.completed_at
        ? Math.max(0, Math.round((entry.completed_at - entry.started_at) / 1000))
        : undefined,
      updatedAt: toTime(entry.completed_at),
      gender: entry.gender === 'FEMALE' ? 'Nữ' : entry.gender === 'MALE' ? 'Nam' : undefined,
      insuranceCode: entry.insurance_num || undefined,
      intakeNote: entry.intake_note || entry.chief_complaint || undefined,
      orders: (entry.orders || []).map((order) => ({
        id: order.id,
        serviceTypeId: order.serviceTypeId,
        type: order.type,
        name: order.name,
        room: order.room,
        ticketNum: order.ticketNum || undefined,
        startAt: Number(order.startAt),
        readyAt: Number(order.readyAt),
        resultSummary: order.resultSummary || '',
        resultDetail: typeof order.resultDetail === 'string'
          ? order.resultDetail
          : order.resultDetail ? JSON.stringify(order.resultDetail) : undefined,
        status: order.status,
      })),
      record: entry.diagnosis_text || entry.examination_note
        ? {
            chiefComplaint: entry.chief_complaint || '',
            examinationNote: entry.examination_note || '',
            diagnosisText: entry.diagnosis_text || '',
            vitals: { pulse: '', bp: '', temp: '', spo2: '' },
          }
        : undefined,
      callCount: 0,
    };
    room.patients.push(patient);
  }

  res.json(Array.from(clinicsById.values()));
});

router.get('/diagnostic-services', requireRole('doctor'), requirePermission('cls:view'), async (req, res) => {
  const rows = await prisma.service_types.findMany({
    where: { category: { in: ['LAB', 'IMAGING'] } },
    select: { service_type_id: true, name: true, category: true },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  });
  res.json(rows.map((item) => ({
    service_type_id: item.service_type_id,
    type: item.category,
    name: item.name,
    room: 'Địa điểm chưa cấu hình',
  })));
});

router.get('/users', requireRole(...STAFF_ROLES), async (req, res) => {
  const rows = await prisma.$queryRaw`
    SELECT u.user_id, u.username, u.full_name, u.user_type, u.status,
           u.email, u.phone_num, COALESCE(d.clinic_id, s.clinic_id) AS clinic_id,
           p.code AS patient_code, d.code AS doctor_code, d.license_num,
           u.created_at,
           COALESCE(string_agg(DISTINCT r.name, ','), '') AS role_names
    FROM users u
    LEFT JOIN doctors d ON d.doctor_id = u.user_id
    LEFT JOIN staff s ON s.staff_id = u.user_id
    LEFT JOIN patients p ON p.patient_id = u.user_id
    LEFT JOIN user_roles ur ON ur.user_id = u.user_id
    LEFT JOIN roles r ON r.role_id = ur.role_id
    GROUP BY u.user_id, d.clinic_id, d.code, d.license_num, s.clinic_id, p.code
    ORDER BY u.full_name`;
  res.json(
    rows.flatMap((row) => {
      const roles = row.role_names.toLowerCase().replace(/[^a-z,]/g, '').split(',');
      const role =
        row.user_type === 'ADMIN'
          ? 'admin'
          : row.user_type === 'DOCTOR'
            ? 'doctor'
            : row.user_type === 'PATIENT'
              ? 'patient'
              : roles.includes('headnurse')
                ? 'headnurse'
                  : roles.includes('nurse')
                    ? 'nurse'
                    : row.user_type === 'STAFF'
                      ? 'staff'
                      : null;
      if (!role) return [];
      return {
        username: row.username || row.user_id,
        user_id: row.user_id,
        fullName: row.full_name,
        role,
        room: row.clinic_id,
        status: row.status === 'ACTIVE' ? 'active' : 'locked',
        email: row.email || '',
        phone: row.phone_num || '',
        patientCode: row.patient_code || undefined,
        doctor_code: row.doctor_code || undefined,
        license_num: row.license_num || undefined,
        created_at: row.created_at,
      };
    }),
  );
});

const normalizeRole = (name) => name.toLowerCase().replace(/[^a-z]/g, '');
const activationHash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const ROLE_NAMES = {
  headnurse: 'HeadNurse',
  nurse: 'Nurse',
  staff: 'Staff',
};

async function roleForUser(user) {
  if (user.user_type === 'ADMIN') return 'admin';
  if (user.user_type === 'DOCTOR') return 'doctor';
  if (user.user_type === 'PATIENT') return 'patient';
  const rows = await prisma.$queryRaw`
    SELECT r.name FROM user_roles ur JOIN roles r ON r.role_id = ur.role_id
    WHERE ur.user_id = ${user.user_id}::uuid`;
  const names = rows.map((row) => normalizeRole(row.name));
  if (names.includes('headnurse')) return 'headnurse';
  if (names.includes('nurse')) return 'nurse';
  return 'staff';
}

async function writeAccountAudit(tx, req, action, id, oldValue, newValue) {
  await tx.audit_logs.create({
    data: {
      action,
      entity_type: 'user_account',
      entity_id: id,
      user_id: req.user.id,
      ...(oldValue && { old_value: oldValue }),
      ...(newValue && { new_value: newValue }),
    },
  });
}

router.post('/users', requireRole('admin'), async (req, res) => {
  if (!isNotificationConfigured())
    return res.status(503).json({ error: 'Dịch vụ gửi liên kết kích hoạt chưa được cấu hình' });
  const username = String(req.body?.username ?? '').trim();
  const fullName = String(req.body?.full_name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const phone = String(req.body?.phone_num ?? '').trim();
  const role = String(req.body?.role ?? '');
  const clinicId = req.body?.clinic_id || null;
  const allowed = ['admin', 'headnurse', 'nurse', 'staff', 'doctor', 'patient'];
  if (!username || username.length > 50 || !fullName || fullName.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !allowed.includes(role))
    return res.status(400).json({ error: 'Thông tin tài khoản không hợp lệ' });
  if (['doctor', 'nurse'].includes(role) && !clinicId)
    return res.status(400).json({ error: 'Bác sĩ và điều dưỡng cần được phân công phòng khám' });
  if (role === 'doctor' && (!req.body?.doctor_code || !req.body?.license_num))
    return res.status(400).json({ error: 'Bác sĩ cần có mã bác sĩ và số giấy phép hành nghề' });

  const token = crypto.randomBytes(32).toString('base64url');
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const account = await prisma.$transaction(async (tx) => {
    let user;
    if (role === 'patient') {
      const patients = await tx.patients.findMany({
        where: { code: { equals: String(req.body?.patient_code ?? '').trim(), mode: 'insensitive' } },
        include: { users_patients_patient_idTousers: true },
        take: 2,
      });
      if (patients.length !== 1) {
        const error = new Error('Không tìm thấy mã hồ sơ bệnh nhân duy nhất');
        error.code = 'PATIENT_NOT_FOUND';
        throw error;
      }
      user = patients[0].users_patients_patient_idTousers;
      if (user.hashed_pw) {
        const error = new Error('Hồ sơ bệnh nhân đã có tài khoản đăng nhập');
        error.code = 'PATIENT_ACCOUNT_EXISTS';
        throw error;
      }
      user = await tx.users.update({
        where: { user_id: user.user_id },
        data: {
          username,
          full_name: fullName,
          email,
          phone_num: phone,
          status: 'PENDING',
          updated_at: new Date(),
        },
      });
    } else {
      const userType = role === 'admin' ? 'ADMIN' : role === 'doctor' ? 'DOCTOR' : 'STAFF';
      user = await tx.users.create({
        data: {
          user_type: userType,
          username,
          full_name: fullName,
          email,
          phone_num: phone,
          status: 'PENDING',
        },
      });
      if (role === 'doctor') {
        await tx.doctors.create({
          data: {
            doctor_id: user.user_id,
            code: String(req.body.doctor_code).trim(),
            license_num: String(req.body.license_num).trim(),
            clinic_id: clinicId,
          },
        });
      } else if (role !== 'admin') {
        await tx.staff.create({ data: { staff_id: user.user_id, clinic_id: clinicId } });
        const roleRows = await tx.roles.findMany();
        const target = ROLE_NAMES[role];
        const dbRole = roleRows.find((item) => normalizeRole(item.name) === target.toLowerCase());
        const assignedRole = dbRole ?? await tx.roles.create({ data: { name: target } });
        await tx.user_roles.create({
          data: { user_id: user.user_id, role_id: assignedRole.role_id },
        });
      }
    }

    await tx.$executeRaw`
      INSERT INTO password_reset_tokens (user_id, token_hash, purpose, expires_at, revoke_sessions)
      VALUES (${user.user_id}::uuid, ${activationHash(token)}, 'account_activation', ${expiry}, true)`;
    await writeAccountAudit(tx, req, 'create', user.user_id, null, {
      username, full_name: fullName, email, phone_num: phone, role, clinic_id: clinicId,
      status: 'PENDING',
    });
    return user;
  });

  await deliverNotification({
    recipient: email,
    template: 'account_activation',
    data: { token, expires_at: expiry.toISOString() },
  });
  res.status(201).json({ user_id: account.user_id, message: 'Đã tạo tài khoản và gửi liên kết kích hoạt' });
});

router.patch('/users', requireRole('admin'), async (req, res) => {
  const originalUsername = String(req.body?.original_username ?? '').trim();
  const username = String(req.body?.username ?? '').trim();
  const fullName = String(req.body?.full_name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const phone = String(req.body?.phone_num ?? '').trim();
  const role = String(req.body?.role ?? '');
  const clinicId = req.body?.clinic_id || null;
  const before = await prisma.users.findFirst({ where: { username: originalUsername } });
  if (!before) return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
  const previousRole = await roleForUser(before);
  const sameRoleFamily =
    (before.user_type === 'STAFF' && ['headnurse', 'nurse', 'staff'].includes(role)) ||
    (before.user_type === 'DOCTOR' && role === 'doctor') ||
    (before.user_type === 'PATIENT' && role === 'patient') ||
    (before.user_type === 'ADMIN' && role === 'admin');
  if (!sameRoleFamily)
    return res.status(400).json({ error: 'Không thể đổi loại người dùng của tài khoản hiện có' });
  if (!username || !fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone)
    return res.status(400).json({ error: 'Thông tin tài khoản không hợp lệ' });
  if (['doctor', 'nurse'].includes(role) && !clinicId)
    return res.status(400).json({ error: 'Bác sĩ và điều dưỡng cần được phân công phòng khám' });

  await prisma.$transaction(async (tx) => {
    await tx.users.update({
      where: { user_id: before.user_id },
      data: { username, full_name: fullName, email, phone_num: phone, updated_at: new Date() },
    });
    if (before.user_type === 'STAFF') {
      await tx.staff.update({ where: { staff_id: before.user_id }, data: { clinic_id: clinicId, updated_at: new Date() } });
      if (previousRole !== role) {
        const roleRows = await tx.roles.findMany();
        const targetName = ROLE_NAMES[role];
        const target = roleRows.find((item) => normalizeRole(item.name) === targetName.toLowerCase())
          ?? await tx.roles.create({ data: { name: targetName } });
        await tx.user_roles.deleteMany({ where: { user_id: before.user_id } });
        await tx.user_roles.create({ data: { user_id: before.user_id, role_id: target.role_id } });
      }
    } else if (before.user_type === 'DOCTOR' && clinicId) {
      await tx.doctors.update({ where: { doctor_id: before.user_id }, data: { clinic_id: clinicId, updated_at: new Date() } });
    }
    await writeAccountAudit(tx, req, 'update', before.user_id, {
      username: before.username, full_name: before.full_name, email: before.email, phone_num: before.phone_num,
      role: previousRole,
    }, { username, full_name: fullName, email, phone_num: phone, role, clinic_id: clinicId });
  });
  res.json({ user_id: before.user_id });
});

router.patch('/users/:id/status', requireRole('admin'), async (req, res) => {
  if (!['ACTIVE', 'INACTIVE'].includes(req.body?.status))
    return res.status(400).json({ error: 'Trạng thái tài khoản không hợp lệ' });
  if (req.params.id === req.user.id && req.body.status === 'INACTIVE')
    return res.status(400).json({ error: 'Không thể khóa tài khoản đang đăng nhập' });
  const previous = await prisma.users.findUniqueOrThrow({ where: { user_id: req.params.id } });
  await prisma.$transaction(async (tx) => {
    await tx.users.update({
      where: { user_id: previous.user_id },
      data: { status: req.body.status, updated_at: new Date() },
    });
    await writeAccountAudit(tx, req, req.body.status === 'INACTIVE' ? 'lock' : 'unlock', previous.user_id, {
      status: previous.status,
    }, { status: req.body.status, reason: String(req.body?.reason ?? '').slice(0, 300) });
  });
  res.json({ user_id: previous.user_id, status: req.body.status });
});

router.post('/users/:id/credential-reset', requireRole('admin'), async (req, res) => {
  if (!isNotificationConfigured())
    return res.status(503).json({ error: 'Dịch vụ gửi khôi phục mật khẩu chưa được cấu hình' });
  const channel = req.body?.channel === 'sms' ? 'sms' : req.body?.channel === 'email' ? 'email' : null;
  if (!channel || typeof req.body?.revoke_sessions !== 'boolean')
    return res.status(400).json({ error: 'Kênh gửi hoặc tùy chọn phiên đăng nhập không hợp lệ' });
  const user = await prisma.users.findUniqueOrThrow({
    where: { user_id: req.params.id },
    select: { user_id: true, email: true, phone_num: true, status: true },
  });
  const recipient = channel === 'email' ? user.email : user.phone_num;
  if (!recipient) return res.status(400).json({ error: 'Tài khoản chưa có thông tin liên hệ cho kênh đã chọn' });
  const token = crypto.randomBytes(32).toString('base64url');
  const activation = user.status === 'PENDING';
  const expiry = new Date(Date.now() + (activation ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000));
  await prisma.$executeRaw`
    INSERT INTO password_reset_tokens (user_id, token_hash, purpose, expires_at, revoke_sessions)
    VALUES (
      ${user.user_id}::uuid, ${activationHash(token)},
      ${activation ? 'account_activation' : 'password_reset'},
      ${expiry}, ${req.body.revoke_sessions}
    )`;
  await deliverNotification({
    recipient,
    template: activation ? 'account_activation' : 'password_reset',
    data: { token, expires_at: expiry.toISOString() },
  });
  await prisma.audit_logs.create({
    data: {
      action: 'credential',
      entity_type: 'user_account',
      entity_id: user.user_id,
      user_id: req.user.id,
      new_value: { channel, revoke_sessions: req.body.revoke_sessions },
    },
  });
  res.status(202).json({ message: 'Đã gửi hướng dẫn khôi phục quyền truy cập' });
});

module.exports = router;
