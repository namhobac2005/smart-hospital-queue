// Dùng:  node scripts/set-password.js <username> <mật khẩu>
//        node scripts/set-password.js --all <mật khẩu>   (CHỈ DEV: user nào chưa có mật khẩu)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../src/prisma');

(async () => {
  const [target, password] = process.argv.slice(2);
  if (!target || !password) {
    console.error(
      'Dùng: node scripts/set-password.js <username|--all> <mật khẩu>',
    );
    process.exit(1);
  }
  const hashed_pw = await bcrypt.hash(password, 10);
  const where =
    target === '--all'
      ? { username: { not: null }, hashed_pw: null }
      : { username: target };
  const r = await prisma.users.updateMany({ where, data: { hashed_pw } });
  console.log(
    r.count
      ? `Đã đặt mật khẩu cho ${r.count} tài khoản`
      : 'Không có tài khoản nào khớp',
  );
  await prisma.$disconnect();
})();
