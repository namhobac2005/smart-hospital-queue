const router = require('express').Router();
const prisma = require('../prisma');
const { requireRole } = require('../middlewares/auth');

router.use(requireRole('admin'));

async function writeAudit(tx, req, action, entityType, entityId, oldValue, newValue) {
  await tx.audit_logs.create({
    data: {
      action,
      entity_type: entityType,
      entity_id: entityId,
      user_id: req.user.id,
      ...(oldValue && { old_value: oldValue }),
      ...(newValue && { new_value: newValue }),
    },
  });
}

router.get('/configuration', async (req, res) => {
  const [departments, clinics, services] = await Promise.all([
    prisma.departments.findMany({ orderBy: { name: 'asc' } }),
    prisma.$queryRaw`
      SELECT c.clinic_id, c.code, c.name, c.location, c.status, c.dept_id,
             d.name AS department_name,
             COALESCE(cs.max_queue, 15)::int AS max_queue,
             COALESCE(cs.max_wait_minutes, 30)::int AS max_wait_minutes,
             COALESCE(string_agg(DISTINCT u.full_name, ', '), 'Chưa phân công') AS doctor_names,
             COALESCE(array_agg(DISTINCT cst.service_type_id)
               FILTER (WHERE cst.service_type_id IS NOT NULL), '{}') AS service_ids
      FROM clinics c
      JOIN departments d ON d.dept_id = c.dept_id
      LEFT JOIN clinic_settings cs ON cs.clinic_id = c.clinic_id
      LEFT JOIN doctors doc ON doc.clinic_id = c.clinic_id
      LEFT JOIN users u ON u.user_id = doc.doctor_id
      LEFT JOIN clinic_service_types cst ON cst.clinic_id = c.clinic_id
      GROUP BY c.clinic_id, d.name, cs.max_queue, cs.max_wait_minutes
      ORDER BY c.code`,
    prisma.service_types.findMany({ orderBy: { name: 'asc' } }),
  ]);
  res.json({ departments, clinics, services });
});

router.post('/departments', async (req, res) => {
  const code = String(req.body?.code ?? '').trim();
  const name = String(req.body?.name ?? '').trim();
  if (!code || code.length > 20 || !name || name.length > 100)
    return res.status(400).json({ error: 'Mã khoa hoặc tên khoa không hợp lệ' });
  const department = await prisma.departments.create({
    data: { code, name, description: req.body?.description || null },
  });
  await writeAudit(prisma, req, 'create', 'department', department.dept_id, null, { code, name });
  res.status(201).json(department);
});

router.post('/clinics', async (req, res) => {
  const { dept_id } = req.body ?? {};
  const code = String(req.body?.code ?? '').trim();
  const name = String(req.body?.name ?? '').trim();
  if (!dept_id || !code || code.length > 20 || !name || name.length > 100)
    return res.status(400).json({ error: 'Khoa, mã phòng và tên phòng là bắt buộc' });
  const clinic = await prisma.$transaction(async (tx) => {
    const created = await tx.clinics.create({
      data: {
        dept_id,
        code,
        name,
        type: String(req.body?.type ?? 'CONSULTATION'),
        location: req.body?.location || null,
      },
    });
    await tx.clinic_settings.create({ data: { clinic_id: created.clinic_id } });
    await writeAudit(tx, req, 'create', 'clinic', created.clinic_id, null, {
      code, name, status: created.status,
    });
    return created;
  });
  res.status(201).json(clinic);
});

router.post('/service-types', async (req, res) => {
  const code = String(req.body?.code ?? '').trim();
  const name = String(req.body?.name ?? '').trim();
  const category = String(req.body?.category ?? '').trim().toUpperCase();
  const duration = Number(req.body?.estimated_duration_time);
  if (!code || code.length > 30 || !name || name.length > 100 ||
      !['CONSULTATION', 'LAB', 'IMAGING'].includes(category) ||
      !Number.isInteger(duration) || duration < 1)
    return res.status(400).json({ error: 'Mã, tên, nhóm và thời lượng dịch vụ không hợp lệ' });
  const service = await prisma.service_types.create({
    data: {
      code,
      name,
      category,
      estimated_duration_time: duration,
      default_priority: Number.isInteger(req.body?.default_priority) ? req.body.default_priority : 0,
    },
  });
  await writeAudit(prisma, req, 'create', 'service_type', service.service_type_id, null, {
    code, name, category, estimated_duration_time: duration,
  });
  res.status(201).json(service);
});

router.put('/clinics/:id', async (req, res) => {
  const { status, service_ids, max_queue, max_wait_minutes } = req.body ?? {};
  if (!['ACTIVE', 'INACTIVE'].includes(status))
    return res.status(400).json({ error: 'Trạng thái phòng khám không hợp lệ' });
  if (!Number.isInteger(max_queue) || max_queue < 1 ||
      !Number.isInteger(max_wait_minutes) || max_wait_minutes < 1 ||
      !Array.isArray(service_ids))
    return res.status(400).json({ error: 'Ngưỡng hàng đợi hoặc danh sách dịch vụ không hợp lệ' });

  const clinic = await prisma.$transaction(async (tx) => {
    const previous = await tx.$queryRaw`
      SELECT c.status,
             COALESCE(cs.max_queue, 15)::int AS max_queue,
             COALESCE(cs.max_wait_minutes, 30)::int AS max_wait_minutes,
             COALESCE(array_agg(DISTINCT cst.service_type_id)
               FILTER (WHERE cst.service_type_id IS NOT NULL), '{}') AS service_ids
      FROM clinics c
      LEFT JOIN clinic_settings cs ON cs.clinic_id = c.clinic_id
      LEFT JOIN clinic_service_types cst ON cst.clinic_id = c.clinic_id
      WHERE c.clinic_id = ${req.params.id}::uuid
      GROUP BY c.clinic_id, cs.max_queue, cs.max_wait_minutes`;
    if (!previous.length) {
      const error = new Error('Không tìm thấy phòng khám');
      error.code = 'P2025';
      throw error;
    }
    const updated = await tx.clinics.update({
      where: { clinic_id: req.params.id },
      data: { status },
    });
    await tx.clinic_settings.upsert({
      where: { clinic_id: updated.clinic_id },
      update: { max_queue, max_wait_minutes, updated_at: new Date() },
      create: { clinic_id: updated.clinic_id, max_queue, max_wait_minutes },
    });
    await tx.clinic_service_types.deleteMany({ where: { clinic_id: updated.clinic_id } });
    if (service_ids.length) {
      await tx.clinic_service_types.createMany({
        data: [...new Set(service_ids)].map((service_type_id) => ({
          clinic_id: updated.clinic_id,
          service_type_id,
        })),
      });
    }
    await writeAudit(tx, req, 'update', 'clinic', updated.clinic_id, previous[0], {
      status, service_ids: [...new Set(service_ids)], max_queue, max_wait_minutes,
    });
    return updated;
  });
  res.json(clinic);
});

router.get('/roles', async (req, res) => {
  const roles = await prisma.roles.findMany({
    include: { role_permissions: { include: { permissions: true } } },
    orderBy: { name: 'asc' },
  });
  res.json(roles.map((role) => ({
    id: role.role_id,
    name: role.name,
    description: role.description,
    permissions: role.role_permissions.map((item) => item.permissions.code),
  })));
});

router.put('/roles/:id/permissions', async (req, res) => {
  const permissions = [...new Set(req.body?.permissions ?? [])];
  if (!Array.isArray(req.body?.permissions) || permissions.some((code) =>
    typeof code !== 'string' || !/^[a-z_]+:(view|create|edit|admin)$/.test(code),
  )) return res.status(400).json({ error: 'Danh sách quyền không hợp lệ' });

  await prisma.$transaction(async (tx) => {
    const role = await tx.roles.findUniqueOrThrow({ where: { role_id: req.params.id } });
    for (const code of permissions) {
      await tx.permissions.upsert({
        where: { code },
        update: {},
        create: { code, description: code },
      });
    }
    await tx.role_permissions.deleteMany({ where: { role_id: role.role_id } });
    if (permissions.length) {
      const rows = await tx.permissions.findMany({ where: { code: { in: permissions } } });
      await tx.role_permissions.createMany({
        data: rows.map((permission) => ({
          role_id: role.role_id,
          permission_id: permission.permission_id,
        })),
      });
    }
    await tx.$executeRaw`
      INSERT INTO role_permission_settings (role_id)
      VALUES (${role.role_id}::uuid)
      ON CONFLICT (role_id) DO UPDATE SET configured_at = now()`;
    await writeAudit(tx, req, 'permission', 'role', role.role_id, null, { permissions });
  });
  res.status(204).end();
});

router.get('/schedules', async (req, res) => {
  const date = String(req.query.date ?? '');
  const clinicId = typeof req.query.clinic_id === 'string' ? req.query.clinic_id : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
    return res.status(400).json({ error: 'Ngày làm việc không hợp lệ' });
  const rows = await prisma.$queryRaw`
    SELECT ss.schedule_id, ss.staff_id, u.full_name, u.username, s.clinic_id,
           c.name AS clinic_name, ss.work_date,
           to_char(ss.starts_at, 'HH24:MI') AS starts_at,
           to_char(ss.ends_at, 'HH24:MI') AS ends_at, ss.status
    FROM staff_schedules ss
    JOIN staff s ON s.staff_id = ss.staff_id
    JOIN users u ON u.user_id = ss.staff_id
    JOIN clinics c ON c.clinic_id = ss.clinic_id
    WHERE ss.work_date = ${date}::date
      AND (${clinicId}::uuid IS NULL OR ss.clinic_id = ${clinicId}::uuid)
    ORDER BY ss.starts_at, u.full_name`;
  res.json(rows);
});

router.post('/schedules', async (req, res) => {
  const { staff_id, clinic_id, work_date, starts_at, ends_at } = req.body ?? {};
  if (!staff_id || !clinic_id || !/^\d{4}-\d{2}-\d{2}$/.test(work_date ?? '') ||
      !/^\d{2}:\d{2}$/.test(starts_at ?? '') || !/^\d{2}:\d{2}$/.test(ends_at ?? '') ||
      starts_at >= ends_at)
    return res.status(400).json({ error: 'Thông tin ca làm việc không hợp lệ' });
  const schedule = await prisma.$transaction(async (tx) => {
    const staffRecord = await tx.staff.findUniqueOrThrow({ where: { staff_id } });
    const result = await tx.$queryRaw`
      INSERT INTO staff_schedules (staff_id, clinic_id, work_date, starts_at, ends_at, created_by)
      VALUES (
        ${staffRecord.staff_id}::uuid, ${clinic_id}::uuid, ${work_date}::date,
        ${starts_at}::time, ${ends_at}::time, ${req.user.id}::uuid
      )
      RETURNING schedule_id, staff_id, clinic_id, work_date, starts_at, ends_at, status`;
    await writeAudit(tx, req, 'create', 'staff_schedule', result[0].schedule_id, null, {
      staff_id, clinic_id, work_date, starts_at, ends_at,
    });
    return result[0];
  });
  res.status(201).json(schedule);
});

router.delete('/schedules/:id', async (req, res) => {
  const rows = await prisma.$queryRaw`
    DELETE FROM staff_schedules WHERE schedule_id = ${req.params.id}::uuid
    RETURNING schedule_id, staff_id, clinic_id, work_date, starts_at, ends_at, status`;
  if (!rows.length) return res.status(404).json({ error: 'Không tìm thấy ca làm việc' });
  await writeAudit(prisma, req, 'update', 'staff_schedule', rows[0].schedule_id, rows[0], { deleted: true });
  res.status(204).end();
});

router.get('/audit', async (req, res) => {
  const days = Number(req.query.days ?? 7);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 100)));
  if (![1, 7, 30, 3650].includes(days))
    return res.status(400).json({ error: 'Khoảng thời gian không hợp lệ' });
  const action = typeof req.query.action === 'string' ? req.query.action : null;
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rows = await prisma.$queryRaw`
    SELECT a.log_id, a.action, a.entity_type, a.entity_id,
           a.old_value, a.new_value, a.created_at,
           u.full_name AS actor_name, u.username AS actor_username, u.user_type
    FROM audit_logs a
    LEFT JOIN users u ON u.user_id = a.user_id
    WHERE a.created_at >= now() - (${days}::int * interval '1 day')
      AND (${action}::text IS NULL OR a.action = ${action})
      AND (
        ${query}::text = ''
        OR coalesce(u.full_name, '') ILIKE ${`%${query}%`}
        OR coalesce(u.username, '') ILIKE ${`%${query}%`}
        OR a.entity_type ILIKE ${`%${query}%`}
        OR a.entity_id::text ILIKE ${`%${query}%`}
        OR a.action ILIKE ${`%${query}%`}
      )
    ORDER BY a.created_at DESC
    LIMIT ${limit}`;
  res.json(rows.map((row) => ({
    id: row.log_id,
    ts: row.created_at,
    actor: row.actor_name || row.actor_username || 'Hệ thống',
    actorRole: row.user_type || '',
    action: row.action,
    entityType: row.entity_type,
    entity: row.entity_id,
    details: JSON.stringify(row.new_value ?? {}),
    changes: row.old_value && row.new_value
      ? Object.keys(row.new_value).map((field) => ({
          field,
          before: String(row.old_value[field] ?? ''),
          after: String(row.new_value[field] ?? ''),
        }))
      : [],
    ip: '',
  })));
});

router.get('/analytics', async (req, res) => {
  const days = Number(req.query.days ?? 1);
  if (![1, 7, 30, 365].includes(days))
    return res.status(400).json({ error: 'Khoảng thời gian không hợp lệ' });
  const clinicId = typeof req.query.clinic_id === 'string' ? req.query.clinic_id : null;
  const serviceTypeId = typeof req.query.service_type_id === 'string' ? req.query.service_type_id : null;
  const rows = await prisma.$queryRaw`
    SELECT q.clinic_id, c.name AS clinic_name,
           st.service_type_id, st.name AS service_name,
           qe.status, qe.check_in_at, qe.called_at, qe.completed_at
    FROM queue_entries qe
    JOIN queues q ON q.queue_id = qe.queue_id
    JOIN clinics c ON c.clinic_id = q.clinic_id
    JOIN service_requests sr ON sr.service_req_id = qe.service_req_id
    JOIN service_types st ON st.service_type_id = sr.service_type_id
    WHERE qe.check_in_at >= (current_date - (${days}::int - 1))
      AND (${clinicId}::uuid IS NULL OR q.clinic_id = ${clinicId}::uuid)
      AND (${serviceTypeId}::uuid IS NULL OR st.service_type_id = ${serviceTypeId}::uuid)
    ORDER BY qe.check_in_at`;

  const clinics = new Map();
  const timeline = new Map();
  const waits = [];
  let completed = 0;
  let skipped = 0;
  let cancelled = 0;
  for (const row of rows) {
    const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(row.check_in_at);
    const hour = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(row.check_in_at);
    const item = clinics.get(row.clinic_id) ?? {
      clinic_id: row.clinic_id, clinic_name: row.clinic_name,
      arrivals: 0, waiting: 0, serving: 0, completed: 0, skipped: 0, cancelled: 0,
    };
    item.arrivals++;
    if (row.status === 'WAITING') item.waiting++;
    if (row.status === 'IN_SERVICE') item.serving++;
    if (row.status === 'COMPLETED') {
      item.completed++;
      completed++;
      if (row.called_at) waits.push((row.called_at.getTime() - row.check_in_at.getTime()) / 60000);
    }
    if (row.status === 'SKIPPED') { item.skipped++; skipped++; }
    if (row.status === 'CANCELLED') { item.cancelled++; cancelled++; }
    clinics.set(row.clinic_id, item);
    const key = days === 1 ? hour : day;
    const point = timeline.get(key) ?? { label: key, arrivals: 0, completed: 0 };
    point.arrivals++;
    if (row.status === 'COMPLETED') point.completed++;
    timeline.set(key, point);
  }
  const sortedWaits = waits.sort((a, b) => a - b);
  res.json({
    arrivals: rows.length,
    completed,
    skipped,
    cancelled,
    waiting: [...clinics.values()].reduce((sum, item) => sum + item.waiting, 0),
    serving: [...clinics.values()].reduce((sum, item) => sum + item.serving, 0),
    avg_wait: sortedWaits.length
      ? Math.round(sortedWaits.reduce((sum, value) => sum + value, 0) / sortedWaits.length)
      : null,
    median_wait: sortedWaits.length
      ? Math.round(sortedWaits[Math.floor(sortedWaits.length / 2)])
      : null,
    clinics: [...clinics.values()],
    timeline: [...timeline.values()],
    updated_at: new Date(),
  });
});

module.exports = router;
