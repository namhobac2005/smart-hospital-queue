const router = require('express').Router();
const prisma = require('../prisma');
const { requirePatientAccess } = require('../middlewares/auth');

router.post(
  '/',
  requirePatientAccess((req) => req.body?.patient_id),
  async (req, res) => {
    const { patient_id, doctor_id, service_type_id, apm_id } = req.body;
    const booked_by = req.user.id; // lấy từ token, không tin body

    const result = await prisma.$transaction(async (tx) => {
      const st = await tx.service_types.findUniqueOrThrow({
        where: { service_type_id },
      });
      const reg = await tx.registrations.create({
        data: { patient_id, doctor_id, booked_by, apm_id: apm_id ?? null },
      });
      const sr = await tx.service_requests.create({
        data: {
          reg_id: reg.reg_id,
          patient_id,
          service_type_id,
          category: st.category,
          ordered_by: booked_by,
        },
      });
      return { registration: reg, service_request: sr };
    });

    res.status(201).json(result);
  },
);

module.exports = router;
