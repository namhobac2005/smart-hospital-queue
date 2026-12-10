require('dotenv').config();
const express = require('express');
const cors = require('cors');
const errorHandler = require('./middlewares/errorHandler');
const { requireAuth } = require('./middlewares/auth');

const app = express();
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
  }),
);
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/auth', require('./routes/auth'));

// Mọi route bên dưới đều cần đăng nhập
app.use(requireAuth);
app.use('/', require('./routes/lookup'));
app.use('/patients', require('./routes/patients'));
app.use('/registrations', require('./routes/registrations'));
app.use('/queues', require('./routes/queues'));
app.use('/queue-entries', require('./routes/queueEntries'));
app.use('/staff', require('./routes/staff'));
app.use('/admin', require('./routes/admin'));
app.use('/patient-guardians', require('./routes/patientGuardians'));

app.use(errorHandler);

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`API chạy tại http://localhost:${port}`));
