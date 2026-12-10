const router = require('express').Router();
const prisma = require('../prisma');

router.get('/departments', async (req, res) => {
  res.json(await prisma.departments.findMany({ where: { status: 'ACTIVE' } }));
});

router.get('/clinics', async (req, res) => {
  const { dept_id } = req.query;
  res.json(
    await prisma.clinics.findMany({
      where: { status: 'ACTIVE', ...(dept_id && { dept_id }) },
    }),
  );
});

router.get('/service-types', async (req, res) => {
  res.json(await prisma.service_types.findMany());
});

router.get('/doctors', async (req, res) => {
  const rows = await prisma.$queryRaw`
    SELECT d.doctor_id, d.code, d.specialization, c.clinic_id,
           dep.dept_id, dep.name AS department_name,
           c.name AS clinic_name, c.location, u.full_name
    FROM doctors d
    JOIN users u ON u.user_id = d.doctor_id
    JOIN clinics c ON c.clinic_id = d.clinic_id
    JOIN departments dep ON dep.dept_id = c.dept_id
    WHERE u.status = 'ACTIVE' AND c.status = 'ACTIVE'
      AND dep.status = 'ACTIVE'
    ORDER BY dep.name, c.name, u.full_name`;
  res.json(rows);
});

router.get('/check-in-options', async (req, res) => {
  const rows = await prisma.$queryRaw`
    SELECT c.clinic_id, c.name AS clinic_name, c.location,
           d.name AS department_name, st.service_type_id, st.name AS service_name,
           st.category
    FROM clinics c
    JOIN departments d ON d.dept_id = c.dept_id
    JOIN clinic_service_types cst ON cst.clinic_id = c.clinic_id
    JOIN service_types st ON st.service_type_id = cst.service_type_id
    WHERE c.status = 'ACTIVE'
      AND d.status = 'ACTIVE'
      AND EXISTS (
        SELECT 1
        FROM doctors doc
        JOIN users u ON u.user_id = doc.doctor_id
        WHERE doc.clinic_id = c.clinic_id AND u.status = 'ACTIVE'
      )
    ORDER BY d.name, c.name, st.name`;
  res.json(
    rows.reduce((clinics, row) => {
      let clinic = clinics.find((item) => item.clinic_id === row.clinic_id);
      if (!clinic) {
        clinic = {
          clinic_id: row.clinic_id,
          clinic_name: row.clinic_name,
          department_name: row.department_name,
          location: row.location,
          services: [],
        };
        clinics.push(clinic);
      }
      clinic.services.push({
        service_type_id: row.service_type_id,
        service_name: row.service_name,
        category: row.category,
      });
      return clinics;
    }, []),
  );
});

module.exports = router;
