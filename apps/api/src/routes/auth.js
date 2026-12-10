const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const rateLimit = require('express-rate-limit');
const prisma = require('../prisma');
const { signToken, requireAuth } = require('../middlewares/auth');
const {
  deliverNotification,
  isNotificationConfigured,
} = require('../services/notificationProvider');

// Dùng để so khớp giả khi không có user, tránh lộ "tài khoản có tồn tại không" qua thời gian phản hồi
const DUMMY_HASH = bcrypt.hashSync('khong-co-tai-khoan', 10);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Thử đăng nhập quá nhiều lần, vui lòng đợi 15 phút' },
});

const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Đăng ký quá nhiều lần, vui lòng thử lại sau' },
});
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Đã yêu cầu quá nhiều lần. Vui lòng thử lại sau.' },
});
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// users.user_type (PATIENT/DOCTOR/STAFF/ADMIN) -> role của frontend.
// STAFF phân biệt điều dưỡng / điều dưỡng trưởng qua bảng roles (user_roles).
async function resolveRole(user) {
  if (user.user_type === 'ADMIN') return 'admin';
  if (user.user_type === 'DOCTOR') return 'doctor';
  if (user.user_type === 'PATIENT') return 'patient';

  const rows = await prisma.user_roles.findMany({
    where: { user_id: user.user_id },
    include: { roles: true },
  });
  const names = rows.map((r) =>
    r.roles.name.toLowerCase().replace(/[^a-z]/g, ''),
  );
  if (names.includes('headnurse')) return 'headnurse';
  if (names.includes('nurse')) return 'nurse';
  if (user.user_type === 'STAFF') return 'staff';
  return null;
}

async function buildProfile(user, role) {
  const profile = {
    user_id: user.user_id,
    username: user.username,
    full_name: user.full_name,
    role,
    email: user.email,
    phone_num: user.phone_num,
  };

  if (role === 'doctor') {
    const d = await prisma.doctors.findUnique({
      where: { doctor_id: user.user_id },
      select: { clinic_id: true, specialization: true },
    });
    profile.clinic_id = d?.clinic_id ?? null;
    profile.specialization = d?.specialization ?? null;
  }

  if (role === 'staff') {
    const staffRecord = await prisma.staff.findUnique({
      where: { staff_id: user.user_id },
      select: { clinic_id: true },
    });
    profile.clinic_id = staffRecord?.clinic_id ?? null;
  }

  if (role === 'patient') {
    // Danh sách hồ sơ tài khoản này được thao tác: bản thân + người thân đang giám hộ
    profile.people = await prisma.$queryRaw`
      SELECT * FROM (
        SELECT p.patient_id, p.code, p.insurance_num, u.full_name, u.dob,
               u.gender, u.national_id, u.phone_num, 'SELF'::varchar AS relationship
          FROM patients p JOIN users u ON u.user_id = p.patient_id
         WHERE p.patient_id = ${user.user_id}::uuid
        UNION ALL
        SELECT p.patient_id, p.code, p.insurance_num, u.full_name, u.dob,
               u.gender, u.national_id, u.phone_num, g.relationship
          FROM patient_guardians g
          JOIN patients p ON p.patient_id = g.patient_id
          JOIN users u    ON u.user_id = p.patient_id
         WHERE g.guardian_user_id = ${user.user_id}::uuid
           AND g.revoked_at IS NULL
           AND g.patient_id <> ${user.user_id}::uuid
      ) t
      ORDER BY (relationship = 'SELF') DESC, full_name`;
  }
  return profile;
}

router.post('/register', registrationLimiter, async (req, res) => {
  const patientCode = String(req.body?.patientCode ?? '').trim();
  const nationalId = String(req.body?.nationalId ?? '').trim();
  const username = String(req.body?.username ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase() || null;
  const phone = String(req.body?.phone ?? '').trim() || null;
  const password = String(req.body?.password ?? '');
  if (!patientCode || !nationalId || !username || !password)
    return res
      .status(400)
      .json({ error: 'Vui lòng nhập mã hồ sơ, CCCD, tên đăng nhập và mật khẩu' });
  if (username.length < 3 || username.length > 50)
    return res.status(400).json({ error: 'Tên đăng nhập cần từ 3 đến 50 ký tự' });
  if (password.length < 8)
    return res.status(400).json({ error: 'Mật khẩu cần có ít nhất 8 ký tự' });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ error: 'Email không hợp lệ' });
  const phoneDigits = phone?.replace(/\D/g, '') ?? '';
  if (phone && (!/^\+?[\d\s().-]+$/.test(phone) || phoneDigits.length < 7 || phoneDigits.length > 15))
    return res.status(400).json({ error: 'Số điện thoại không hợp lệ' });

  const patient = await prisma.$queryRaw`
    SELECT u.user_id, u.user_type, u.status, u.hashed_pw
    FROM patients p
    JOIN users u ON u.user_id = p.patient_id
    WHERE upper(p.code) = upper(${patientCode})
      AND u.national_id = ${nationalId}
      AND u.user_type = 'PATIENT'
    LIMIT 1`;
  if (!patient.length)
    return res.status(400).json({ error: 'Không tìm thấy hồ sơ khớp với mã hồ sơ và CCCD' });
  if (patient[0].hashed_pw)
    return res.status(409).json({ error: 'Hồ sơ này đã có tài khoản. Hãy đăng nhập hoặc liên hệ hỗ trợ.' });
  if (!['ACTIVE', 'INACTIVE', 'PENDING'].includes(patient[0].status))
    return res.status(409).json({ error: 'Hồ sơ hiện không thể kích hoạt tài khoản' });

  const duplicate = await prisma.$queryRaw`
    SELECT user_id
    FROM users
    WHERE user_id <> ${patient[0].user_id}::uuid
      AND (
        lower(coalesce(username, '')) = lower(${username})
        OR (${email}::text IS NOT NULL AND lower(coalesce(email, '')) = lower(${email ?? ''}))
      )
    LIMIT 1`;
  if (duplicate.length)
    return res.status(409).json({ error: 'Tên đăng nhập hoặc email đã được sử dụng' });

  const hashedPw = await bcrypt.hash(password, 12);
  try {
    const updated = await prisma.users.updateMany({
      where: {
        user_id: patient[0].user_id,
        user_type: 'PATIENT',
        status: { in: ['ACTIVE', 'INACTIVE', 'PENDING'] },
        OR: [{ hashed_pw: null }, { hashed_pw: '' }],
      },
      data: {
        username,
        ...(email && { email }),
        ...(phone && { phone_num: phone }),
        hashed_pw: hashedPw,
        status: 'ACTIVE',
        updated_at: new Date(),
      },
    });
    if (!updated.count)
      return res.status(409).json({ error: 'Hồ sơ vừa được kích hoạt hoặc đã thay đổi. Hãy đăng nhập.' });
  } catch (error) {
    if (error.code === 'P2002')
      return res.status(409).json({ error: 'Tên đăng nhập hoặc email đã được sử dụng' });
    throw error;
  }

  const user = await prisma.users.findUnique({
    where: { user_id: patient[0].user_id },
  });
  const role = await resolveRole(user);
  res.status(201).json({
    token: signToken(user.user_id, role),
    user: await buildProfile(user, role),
  });
});

router.post('/login', loginLimiter, async (req, res) => {
  const identifier = String(req.body?.username ?? '').trim();
  const password = String(req.body?.password ?? '');
  if (!identifier || !password)
    return res
      .status(400)
      .json({ error: 'Vui lòng nhập email, số điện thoại hoặc tên đăng nhập và mật khẩu' });

  const phoneDigits = identifier.replace(/\D/g, '');
  const isPhone = /^\+?[\d\s().-]+$/.test(identifier) && phoneDigits.length >= 7;
  const users = await prisma.$queryRaw`
    SELECT *
    FROM users
    WHERE lower(coalesce(username, '')) = lower(${identifier})
      OR lower(coalesce(email, '')) = lower(${identifier})
      OR (
        ${isPhone}
        AND regexp_replace(coalesce(phone_num, ''), '[^0-9]', '', 'g') = ${phoneDigits}
      )`;
  const matches = await Promise.all(
    users.map(async (user) =>
      user.hashed_pw && (await bcrypt.compare(password, user.hashed_pw))
        ? user
        : null,
    ),
  );
  const validUsers = matches.filter(Boolean);
  if (!validUsers.length) {
    await bcrypt.compare(password, DUMMY_HASH);
    return res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu' });
  }
  if (validUsers.length > 1)
    return res.status(401).json({ error: 'Sai tài khoản hoặc mật khẩu' });
  const user = validUsers[0];

  // Chỉ báo "bị khóa" sau khi mật khẩu đúng, để không lộ tài khoản nào tồn tại
  if (user.status !== 'ACTIVE')
    return res
      .status(403)
      .json({ error: 'Tài khoản đã bị khóa hoặc ngừng hoạt động' });

  const role = await resolveRole(user);
  if (!role)
    return res.status(403).json({ error: 'Loại tài khoản chưa được hỗ trợ' });
  await prisma.audit_logs.create({
    data: {
      action: 'login',
      entity_type: 'user_session',
      entity_id: user.user_id,
      user_id: user.user_id,
    },
  });
  res.json({
    token: signToken(user.user_id, role),
    user: await buildProfile(user, role),
  });
});

// Frontend gọi khi mở lại trang để khôi phục phiên và lấy hồ sơ mới nhất
router.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.users.findUnique({
    where: { user_id: req.user.id },
  });
  if (!user) return res.status(401).json({ error: 'Tài khoản không còn hiệu lực' });
  const role = await resolveRole(user);
  if (!role)
    return res.status(403).json({ error: 'Loại tài khoản chưa được hỗ trợ' });
  res.json({ user: await buildProfile(user, role) });
});

router.post('/password/change', requireAuth, async (req, res) => {
  const currentPassword = String(req.body?.current_password ?? '');
  const newPassword = String(req.body?.new_password ?? '');
  if (newPassword.length < 8)
    return res.status(400).json({ error: 'Mật khẩu mới cần có ít nhất 8 ký tự' });
  const user = await prisma.users.findUnique({
    where: { user_id: req.user.id },
    select: { hashed_pw: true },
  });
  if (!user?.hashed_pw || !(await bcrypt.compare(currentPassword, user.hashed_pw)))
    return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng' });
  const now = new Date();
  await prisma.$transaction([
    prisma.users.update({
      where: { user_id: req.user.id },
      data: { hashed_pw: await bcrypt.hash(newPassword, 12), password_changed_at: now, updated_at: now },
    }),
    prisma.audit_logs.create({
      data: {
        action: 'update',
        entity_type: 'user_credentials',
        entity_id: req.user.id,
        user_id: req.user.id,
        new_value: { password_changed: true },
      },
    }),
  ]);
  res.json({ message: 'Đã đổi mật khẩu. Vui lòng đăng nhập lại trên các thiết bị khác.' });
});

router.post('/password-reset/request', resetLimiter, async (req, res) => {
  if (!isNotificationConfigured())
    return res.status(503).json({ error: 'Dịch vụ gửi khôi phục mật khẩu chưa được cấu hình' });
  const identifier = String(req.body?.identifier ?? '').trim();
  if (identifier.length < 3 || identifier.length > 150)
    return res.status(202).json({ message: 'Nếu tài khoản hợp lệ, hướng dẫn khôi phục sẽ được gửi đến thông tin liên hệ đã đăng ký.' });
  const phoneDigits = identifier.replace(/\D/g, '');
  const rows = await prisma.$queryRaw`
    SELECT user_id, email, phone_num
    FROM users
    WHERE status = 'ACTIVE'
      AND (
        lower(coalesce(username, '')) = lower(${identifier})
        OR lower(coalesce(email, '')) = lower(${identifier})
        OR (${phoneDigits.length >= 7}
          AND regexp_replace(coalesce(phone_num, ''), '[^0-9]', '', 'g') = ${phoneDigits})
      )
    LIMIT 2`;
  if (rows.length === 1) {
    const user = rows[0];
    const destination = user.email || user.phone_num;
    if (destination) {
      const token = crypto.randomBytes(32).toString('base64url');
      const tokenHash = hashToken(token);
      const expiry = new Date(Date.now() + 15 * 60 * 1000);
      await prisma.$executeRaw`
        INSERT INTO password_reset_tokens (user_id, token_hash, purpose, expires_at, revoke_sessions)
        VALUES (${user.user_id}::uuid, ${tokenHash}, 'password_reset', ${expiry}, true)`;
      await deliverNotification({
        recipient: destination,
        template: 'password_reset',
        data: { token, expires_at: expiry.toISOString() },
      });
    }
  }
  res.status(202).json({ message: 'Nếu tài khoản hợp lệ, hướng dẫn khôi phục sẽ được gửi đến thông tin liên hệ đã đăng ký.' });
});

router.post('/password-reset/complete', resetLimiter, async (req, res) => {
  const token = String(req.body?.token ?? '');
  const password = String(req.body?.password ?? '');
  if (!token || password.length < 8)
    return res.status(400).json({ error: 'Liên kết hoặc mật khẩu không hợp lệ' });
  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw`
      SELECT token_id, user_id, revoke_sessions
      FROM password_reset_tokens
      WHERE token_hash = ${hashToken(token)}
        AND purpose = 'password_reset'
        AND consumed_at IS NULL
        AND expires_at > now()
      FOR UPDATE`;
    const reset = rows[0];
    if (!reset) return false;
    const now = new Date();
    await tx.users.update({
      where: { user_id: reset.user_id },
      data: {
        hashed_pw: await bcrypt.hash(password, 12),
        ...(reset.revoke_sessions ? { password_changed_at: now } : {}),
        updated_at: now,
      },
    });
    await tx.$executeRaw`
      UPDATE password_reset_tokens SET consumed_at = now()
      WHERE token_id = ${reset.token_id}::uuid`;
    await tx.audit_logs.create({
      data: {
        action: 'update',
        entity_type: 'user_credentials',
        entity_id: reset.user_id,
        user_id: reset.user_id,
        new_value: { password_reset: true, sessions_revoked: reset.revoke_sessions },
      },
    });
    return true;
  });
  if (!result) return res.status(400).json({ error: 'Liên kết khôi phục hết hạn hoặc đã sử dụng' });
  res.json({ message: 'Đã đặt lại mật khẩu' });
});

router.post('/activate', resetLimiter, async (req, res) => {
  const token = String(req.body?.token ?? '');
  const password = String(req.body?.password ?? '');
  if (!token || password.length < 8)
    return res.status(400).json({ error: 'Liên kết kích hoạt hoặc mật khẩu không hợp lệ' });
  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw`
      SELECT token_id, user_id
      FROM password_reset_tokens
      WHERE token_hash = ${hashToken(token)}
        AND purpose = 'account_activation'
        AND consumed_at IS NULL
        AND expires_at > now()
      FOR UPDATE`;
    const activation = rows[0];
    if (!activation) return false;
    const now = new Date();
    await tx.users.update({
      where: { user_id: activation.user_id },
      data: {
        hashed_pw: await bcrypt.hash(password, 12),
        status: 'ACTIVE',
        password_changed_at: now,
        updated_at: now,
      },
    });
    await tx.$executeRaw`
      UPDATE password_reset_tokens SET consumed_at = now()
      WHERE token_id = ${activation.token_id}::uuid`;
    await tx.audit_logs.create({
      data: {
        action: 'update',
        entity_type: 'user_credentials',
        entity_id: activation.user_id,
        user_id: activation.user_id,
        new_value: { account_activated: true },
      },
    });
    return true;
  });
  if (!result) return res.status(400).json({ error: 'Liên kết kích hoạt hết hạn hoặc đã sử dụng' });
  res.json({ message: 'Đã kích hoạt tài khoản. Vui lòng đăng nhập.' });
});

module.exports = router;
