const jwt = require('jsonwebtoken');
const prisma = require('../prisma');

const SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error('Thiếu JWT_SECRET trong .env');

const TOKEN_TTL = process.env.JWT_EXPIRES_IN || '8h';

// Vai trò phía frontend (staff-web): admin | headnurse | nurse | doctor | patient
const STAFF_ROLES = ['admin', 'headnurse', 'nurse', 'staff', 'doctor'];

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const signToken = (userId, role) =>
  jwt.sign({ role }, SECRET, { subject: userId, expiresIn: TOKEN_TTL });

async function requireAuth(req, res, next) {
  const header = req.header('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Chưa đăng nhập' });

  let payload;
  try {
    payload = jwt.verify(token, SECRET, { algorithms: ['HS256'] });
  } catch {
    return res
      .status(401)
      .json({ error: 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại' });
  }

  // Tra theo khóa chính: khóa tài khoản có hiệu lực ngay, không đợi token hết hạn
  const u = await prisma.users.findUnique({
    where: { user_id: payload.sub },
    select: { status: true, password_changed_at: true, user_type: true },
  });
  if (!u || u.status !== 'ACTIVE')
    return res.status(401).json({ error: 'Tài khoản không còn hiệu lực' });
  if (
    u.password_changed_at &&
    payload.iat <= Math.floor(u.password_changed_at.getTime() / 1000)
  )
    return res.status(401).json({ error: 'Mật khẩu đã thay đổi, vui lòng đăng nhập lại' });
  let currentRole =
    u.user_type === 'ADMIN' ? 'admin' :
      u.user_type === 'DOCTOR' ? 'doctor' :
        u.user_type === 'PATIENT' ? 'patient' : null;
  if (u.user_type === 'STAFF') {
    const assigned = await prisma.user_roles.findMany({
      where: { user_id: payload.sub },
      include: { roles: { select: { name: true } } },
    });
    const names = assigned.map((item) => item.roles.name.toLowerCase().replace(/[^a-z]/g, ''));
    currentRole = names.includes('headnurse') ? 'headnurse' : names.includes('nurse') ? 'nurse' : 'staff';
  }
  if (currentRole !== payload.role)
    return res.status(401).json({ error: 'Vai trò tài khoản đã thay đổi, vui lòng đăng nhập lại' });

  req.user = { id: payload.sub, role: payload.role };
  next();
}

const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role)
      ? next()
      : res
          .status(403)
          .json({ error: 'Bạn không có quyền thực hiện thao tác này' });

const requirePermission = (code) => async (req, res, next) => {
  if (req.user?.role === 'admin') return next();
  const rows = await prisma.$queryRaw`
    SELECT EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN role_permission_settings rps ON rps.role_id = ur.role_id
      WHERE ur.user_id = ${req.user.id}::uuid
    ) AS configured,
    EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN role_permissions rp ON rp.role_id = ur.role_id
      JOIN permissions p ON p.permission_id = rp.permission_id
      WHERE ur.user_id = ${req.user.id}::uuid AND p.code = ${code}
    ) AS allowed`;
  if (!rows[0].configured || rows[0].allowed) return next();
  return res.status(403).json({ error: 'Vai trò của bạn không có quyền thực hiện thao tác này' });
};

// Nhân viên: xem mọi bệnh nhân. Bệnh nhân: chỉ chính mình hoặc người đang giám hộ.
async function canAccessPatient(user, patientId) {
  if (STAFF_ROLES.includes(user.role)) return true;
  if (user.id === patientId) return true;
  const g = await prisma.patient_guardians.findFirst({
    where: {
      guardian_user_id: user.id,
      patient_id: patientId,
      revoked_at: null,
    },
  });
  return !!g;
}

// from: hàm lấy patient_id từ request (mặc định lấy :id trên URL)
const requirePatientAccess =
  (from = (req) => req.params.id) =>
  async (req, res, next) => {
    const patientId = from(req);
    // Phải chặn trước: Prisma bỏ qua điều kiện where khi giá trị là undefined
    if (typeof patientId !== 'string' || !UUID_RE.test(patientId))
      return res.status(400).json({ error: 'patient_id không hợp lệ' });
    if (await canAccessPatient(req.user, patientId)) return next();
    res
      .status(403)
      .json({ error: 'Bạn không có quyền với hồ sơ bệnh nhân này' });
  };

module.exports = {
  STAFF_ROLES,
  signToken,
  requireAuth,
  requireRole,
  requirePermission,
  requirePatientAccess,
};
