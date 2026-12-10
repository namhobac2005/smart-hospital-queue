const PRIORITY_REASONS = new Set(['ELDERLY', 'PREGNANT', 'CHILD', 'STAFF']);

function dateOnly(value) {
  if (value == null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function agePriorityReason(dateOfBirth, today) {
  const birthDay = dateOnly(dateOfBirth);
  const todayDay = dateOnly(today);
  if (birthDay == null || todayDay == null || birthDay > todayDay) return null;
  const birth = new Date(birthDay);
  const current = new Date(todayDay);
  let age = current.getUTCFullYear() - birth.getUTCFullYear();
  if (
    current.getUTCMonth() < birth.getUTCMonth() ||
    (current.getUTCMonth() === birth.getUTCMonth() &&
      current.getUTCDate() < birth.getUTCDate())
  ) age -= 1;
  if (age >= 60) return 'ELDERLY';
  if (age < 6) return 'CHILD';
  return null;
}

async function inferAgePriorityReason(tx, patientId) {
  const rows = await tx.$queryRaw`
    SELECT dob, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS today
    FROM users
    WHERE user_id = ${patientId}::uuid`;
  return rows[0] ? agePriorityReason(rows[0].dob, rows[0].today) : null;
}

module.exports = { PRIORITY_REASONS, agePriorityReason, inferAgePriorityReason };
