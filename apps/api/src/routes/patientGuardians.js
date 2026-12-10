const crypto = require('node:crypto');
const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const prisma = require('../prisma');
const {
  deliverNotification,
  isNotificationConfigured,
} = require('../services/notificationProvider');

const requestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Đã yêu cầu quá nhiều mã xác minh. Vui lòng thử lại sau.' },
});
const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Đã thử xác minh quá nhiều lần. Vui lòng thử lại sau.' },
});

const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const digits = (value) => String(value ?? '').replace(/\D/g, '');

router.post('/otp', requestLimiter, async (req, res) => {
  if (!isNotificationConfigured())
    return res.status(503).json({ error: 'Dịch vụ gửi OTP chưa được cấu hình' });
  const nationalId = String(req.body?.national_id ?? '').trim();
  const insuranceNum = String(req.body?.insurance_num ?? '').trim().toUpperCase();
  const fullName = String(req.body?.full_name ?? '').trim().replace(/\s+/g, ' ');
  const phoneNum = digits(req.body?.phone_num);
  const relationship = String(req.body?.relationship ?? '').trim();
  if (!/^\d{12}$/.test(nationalId) || !/^[A-Z]{2}\d{13}$/.test(insuranceNum) ||
      fullName.length < 2 || phoneNum.length < 9 || phoneNum.length > 15 ||
      relationship.length < 1 || relationship.length > 20)
    return res.status(400).json({ error: 'Thông tin xác minh người thân không hợp lệ' });

  const matches = await prisma.$queryRaw`
    SELECT p.patient_id, u.phone_num, u.status
    FROM patients p
    JOIN users u ON u.user_id = p.patient_id
    WHERE u.national_id = ${nationalId}
      AND upper(coalesce(p.insurance_num, '')) = ${insuranceNum}
      AND lower(trim(u.full_name)) = lower(${fullName})
      AND regexp_replace(coalesce(u.phone_num, ''), '[^0-9]', '', 'g') = ${phoneNum}
      AND u.user_type = 'PATIENT'
    LIMIT 2`;
  if (matches.length !== 1 || matches[0].status !== 'ACTIVE' || !matches[0].phone_num)
    return res.status(400).json({ error: 'Không thể xác minh hồ sơ hoặc hồ sơ chưa có số điện thoại hợp lệ' });
  const patient = matches[0];
  if (patient.patient_id === req.user.id)
    return res.status(400).json({ error: 'Không thể liên kết hồ sơ của chính bạn' });

  const existing = await prisma.patient_guardians.findFirst({
    where: { patient_id: patient.patient_id, guardian_user_id: req.user.id, revoked_at: null },
  });
  if (existing) return res.status(409).json({ error: 'Hồ sơ này đã được liên kết' });

  const code = crypto.randomInt(0, 1000000).toString().padStart(6, '0');
  await deliverNotification({
    recipient: patient.phone_num,
    template: 'patient_guardian_verification',
    data: { code, expires_in_minutes: 5 },
  });

  const otp = await prisma.$queryRaw`
    INSERT INTO patient_guardian_otps (
      guardian_user_id, patient_id, relationship, phone_num, code_hash, expires_at
    )
    VALUES (
      ${req.user.id}::uuid, ${patient.patient_id}::uuid, ${relationship},
      ${patient.phone_num}, ${hash(code)}, now() + interval '5 minutes'
    )
    RETURNING otp_id, expires_at`;
  const phone = digits(patient.phone_num);
  res.status(201).json({
    otp_id: otp[0].otp_id,
    expires_at: otp[0].expires_at,
    masked_phone: phone.length >= 4 ? `${phone.slice(0, 2)}••••${phone.slice(-2)}` : '••••',
  });
});

router.post('/otp/:id/verify', verifyLimiter, async (req, res) => {
  const code = String(req.body?.code ?? '');
  if (!/^\d{6}$/.test(code))
    return res.status(400).json({ error: 'Mã xác minh phải gồm 6 chữ số' });

  const result = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw`
      SELECT * FROM patient_guardian_otps
      WHERE otp_id = ${req.params.id}::uuid
        AND guardian_user_id = ${req.user.id}::uuid
      FOR UPDATE`;
    const otp = rows[0];
    if (!otp || otp.verified_at || otp.expires_at <= new Date() || otp.attempts >= 3)
      return { error: 'Mã xác minh hết hạn hoặc không còn hiệu lực' };
    if (!crypto.timingSafeEqual(Buffer.from(otp.code_hash), Buffer.from(hash(code)))) {
      await tx.$executeRaw`
        UPDATE patient_guardian_otps
        SET attempts = attempts + 1
        WHERE otp_id = ${otp.otp_id}::uuid`;
      return { error: 'Mã xác minh không đúng' };
    }

    await tx.patient_guardians.create({
      data: {
        guardian_user_id: req.user.id,
        patient_id: otp.patient_id,
        relationship: otp.relationship,
      },
    });
    await tx.$executeRaw`
      UPDATE patient_guardian_otps
      SET verified_at = now()
      WHERE otp_id = ${otp.otp_id}::uuid`;
    await tx.audit_logs.create({
      data: {
        action: 'create',
        entity_type: 'patient_guardian',
        entity_id: otp.patient_id,
        user_id: req.user.id,
        new_value: { guardian_user_id: req.user.id, relationship: otp.relationship },
      },
    });
    return { patient_id: otp.patient_id };
  });
  if (result.error) return res.status(400).json({ error: result.error });
  res.status(201).json({ patient_id: result.patient_id });
});

router.delete('/:patient_id', async (req, res) => {
  const removed = await prisma.patient_guardians.updateMany({
    where: {
      patient_id: req.params.patient_id,
      guardian_user_id: req.user.id,
      revoked_at: null,
    },
    data: { revoked_at: new Date() },
  });
  if (!removed.count) return res.status(404).json({ error: 'Không tìm thấy liên kết đang hoạt động' });
  await prisma.audit_logs.create({
    data: {
      action: 'update',
      entity_type: 'patient_guardian',
      entity_id: req.params.patient_id,
      user_id: req.user.id,
      old_value: { guardian_user_id: req.user.id, revoked: false },
      new_value: { guardian_user_id: req.user.id, revoked: true },
    },
  });
  res.status(204).end();
});

router.get('/preferences', async (req, res) => {
  const rows = await prisma.$queryRaw`
    SELECT queue_notifications FROM user_preferences
    WHERE user_id = ${req.user.id}::uuid`;
  res.json({ queue_notifications: rows[0]?.queue_notifications ?? true });
});

router.put('/preferences', async (req, res) => {
  if (typeof req.body?.queue_notifications !== 'boolean')
    return res.status(400).json({ error: 'Giá trị tùy chọn thông báo không hợp lệ' });
  const rows = await prisma.$queryRaw`
    INSERT INTO user_preferences (user_id, queue_notifications, updated_at)
    VALUES (${req.user.id}::uuid, ${req.body.queue_notifications}, now())
    ON CONFLICT (user_id) DO UPDATE SET
      queue_notifications = EXCLUDED.queue_notifications,
      updated_at = now()
    RETURNING queue_notifications`;
  res.json(rows[0]);
});

module.exports = router;
