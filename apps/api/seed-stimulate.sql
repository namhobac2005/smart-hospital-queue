-- RESET + SEED demo data. Destructive: clears application rows in the listed tables.
-- Does not drop or alter tables, functions, constraints, or other database structure.
-- Run only against a development/test database, after applying the API migrations.
-- UUIDs are generated with gen_random_uuid() on each run; seed keys map all foreign keys consistently.
-- All seeded accounts use: Hospital123!
-- The password is stored as a bcrypt hash generated with bcryptjs (cost 12).
--
-- Example:
--   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f apps/api/seed-stimulate.sql
--
-- TRUNCATE intentionally has no CASCADE: if another table references these tables
-- but is not part of this reset, PostgreSQL aborts instead of deleting it implicitly.

BEGIN;

CREATE TEMP TABLE seed_uuid_map (
  seed_key text PRIMARY KEY,
  generated_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
) ON COMMIT DROP;

INSERT INTO pg_temp.seed_uuid_map (seed_key) VALUES
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002'),
  ('10000000-0000-4000-8000-000000000003'),
  ('20000000-0000-4000-8000-000000000101'),
  ('20000000-0000-4000-8000-000000000102'),
  ('20000000-0000-4000-8000-000000000103'),
  ('20000000-0000-4000-8000-000000000104'),
  ('30000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000003'),
  ('30000000-0000-4000-8000-000000000004'),
  ('30000000-0000-4000-8000-000000000005'),
  ('30000000-0000-4000-8000-000000000006'),
  ('40000000-0000-4000-8000-000000000001'),
  ('40000000-0000-4000-8000-000000000002'),
  ('40000000-0000-4000-8000-000000000003'),
  ('40000000-0000-4000-8000-000000000004'),
  ('40000000-0000-4000-8000-000000000005'),
  ('40000000-0000-4000-8000-000000000006'),
  ('40000000-0000-4000-8000-000000000011'),
  ('40000000-0000-4000-8000-000000000012'),
  ('40000000-0000-4000-8000-000000000013'),
  ('40000000-0000-4000-8000-000000000014'),
  ('50000000-0000-4000-8000-000000000001'),
  ('50000000-0000-4000-8000-000000000002'),
  ('50000000-0000-4000-8000-000000000003'),
  ('50000000-0000-4000-8000-000000000004'),
  ('50000000-0000-4000-8000-000000000005'),
  ('51000000-0000-4000-8000-000000000001'),
  ('51000000-0000-4000-8000-000000000002'),
  ('51000000-0000-4000-8000-000000000003'),
  ('51000000-0000-4000-8000-000000000004'),
  ('51000000-0000-4000-8000-000000000005'),
  ('51000000-0000-4000-8000-000000000006'),
  ('51000000-0000-4000-8000-000000000007'),
  ('51000000-0000-4000-8000-000000000008'),
  ('51000000-0000-4000-8000-000000000009'),
  ('51000000-0000-4000-8000-000000000010'),
  ('51000000-0000-4000-8000-000000000011'),
  ('51000000-0000-4000-8000-000000000012'),
  ('51000000-0000-4000-8000-000000000013'),
  ('51000000-0000-4000-8000-000000000014'),
  ('51000000-0000-4000-8000-000000000015'),
  ('51000000-0000-4000-8000-000000000016'),
  ('51000000-0000-4000-8000-000000000017'),
  ('51000000-0000-4000-8000-000000000018'),
  ('51000000-0000-4000-8000-000000000019'),
  ('51000000-0000-4000-8000-000000000020'),
  ('51000000-0000-4000-8000-000000000021'),
  ('51000000-0000-4000-8000-000000000022'),
  ('51000000-0000-4000-8000-000000000023'),
  ('51000000-0000-4000-8000-000000000024'),
  ('51000000-0000-4000-8000-000000000025'),
  ('51000000-0000-4000-8000-000000000026'),
  ('51000000-0000-4000-8000-000000000027'),
  ('51000000-0000-4000-8000-000000000028'),
  ('51000000-0000-4000-8000-000000000029'),
  ('60000000-0000-4000-8000-000000000101'),
  ('60000000-0000-4000-8000-000000000102'),
  ('60000000-0000-4000-8000-000000000103'),
  ('60000000-0000-4000-8000-000000000104'),
  ('60000000-0000-4000-8000-000000000105'),
  ('61000000-0000-4000-8000-000000000001'),
  ('62000000-0000-4000-8000-000000000001'),
  ('62000000-0000-4000-8000-000000000002'),
  ('62000000-0000-4000-8000-000000000003'),
  ('62000000-0000-4000-8000-000000000004'),
  ('62000000-0000-4000-8000-000000000006'),
  ('63000000-0000-4000-8000-000000000001'),
  ('63000000-0000-4000-8000-000000000002'),
  ('63000000-0000-4000-8000-000000000003'),
  ('63000000-0000-4000-8000-000000000004'),
  ('63000000-0000-4000-8000-000000000005'),
  ('63000000-0000-4000-8000-000000000006'),
  ('63000000-0000-4000-8000-000000000007'),
  ('63000000-0000-4000-8000-000000000008'),
  ('63000000-0000-4000-8000-000000000009'),
  ('64000000-0000-4000-8000-000000000001'),
  ('64000000-0000-4000-8000-000000000002'),
  ('64000000-0000-4000-8000-000000000003'),
  ('65000000-0000-4000-8000-000000000001'),
  ('65000000-0000-4000-8000-000000000002'),
  ('66000000-0000-4000-8000-000000000001'),
  ('66000000-0000-4000-8000-000000000002'),
  ('66000000-0000-4000-8000-000000000003'),
  ('66000000-0000-4000-8000-000000000004'),
  ('66000000-0000-4000-8000-000000000005'),
  ('66000000-0000-4000-8000-000000000006');

TRUNCATE TABLE
  public.queue_entry_clinical_states,
  public.patient_guardian_otps,
  public.password_reset_tokens,
  public.staff_schedules,
  public.clinic_settings,
  public.user_preferences,
  public.role_permission_settings,
  public.patient_guardians,
  public.queue_entry_status_histories,
  public.queue_status_histories,
  public.audit_logs,
  public.lab_results,
  public.medical_records,
  public.queue_entries,
  public.service_requests,
  public.registrations,
  public.appointments,
  public.queues,
  public.clinic_service_types,
  public.role_permissions,
  public.user_roles,
  public.doctors,
  public.staff,
  public.patients,
  public.service_types,
  public.permissions,
  public.roles,
  public.clinics,
  public.departments,
  public.users
RESTART IDENTITY;

INSERT INTO public.departments (dept_id, code, name, description, status)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '10000000-0000-4000-8000-000000000001'), 'CARDIO', 'Khoa Tim mạch', 'Khoa khám và điều trị tim mạch', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '10000000-0000-4000-8000-000000000002'), 'GENERAL', 'Khoa Khám tổng quát', 'Khám bệnh tổng quát', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '10000000-0000-4000-8000-000000000003'), 'DIAGNOSTICS', 'Khoa Cận lâm sàng', 'Khoa xét nghiệm và chẩn đoán hình ảnh', 'ACTIVE');

INSERT INTO public.clinics (clinic_id, dept_id, code, name, type, location, status)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000101'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '10000000-0000-4000-8000-000000000001'), 'TM-101', 'Phòng Nội Tim mạch 1', 'CONSULTATION', 'Tầng 1, phòng 101', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000102'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '10000000-0000-4000-8000-000000000002'), 'KQ-201', 'Phòng Khám tổng quát 1', 'CONSULTATION', 'Tầng 2, phòng 201', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000103'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '10000000-0000-4000-8000-000000000003'), 'XN-301', 'Phòng Xét nghiệm', 'LAB', 'Tầng 3, phòng 301', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000104'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '10000000-0000-4000-8000-000000000003'), 'CDHA-302', 'Phòng Chẩn đoán hình ảnh', 'IMAGING', 'Tầng 3, phòng 302', 'ACTIVE');

INSERT INTO public.clinic_settings (clinic_id, max_queue, max_wait_minutes)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000101'), 20, 45),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000102'), 15, 30),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000103'), 40, 60),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000104'), 30, 45);

INSERT INTO public.service_types (service_type_id, code, name, category, estimated_duration_time, default_priority)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000001'), 'CONSULT-CARDIO', 'Khám Tim mạch', 'CONSULTATION', 15, 0),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000002'), 'CONSULT-GENERAL', 'Khám tổng quát', 'CONSULTATION', 15, 0),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000003'), 'LAB-CBC', 'Tổng phân tích tế bào máu', 'LAB', 20, 0),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000004'), 'LAB-LIPID', 'Xét nghiệm mỡ máu', 'LAB', 30, 0),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000005'), 'IMG-ECG', 'Điện tâm đồ ECG 12 chuyển đạo', 'IMAGING', 15, 0),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000006'), 'IMG-CHEST', 'X-quang ngực thẳng', 'IMAGING', 25, 0);

INSERT INTO public.clinic_service_types (clinic_id, service_type_id)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000101'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000001')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000102'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000002')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000103'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000003')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000103'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000004')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000104'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000005')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000104'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000006'));

-- Shared bcrypt hash for Hospital123! (bcryptjs, cost 12).
INSERT INTO public.users
  (user_id, user_type, full_name, national_id, dob, gender, address, email, phone_num, username, hashed_pw, status)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000001'), 'ADMIN', 'Quản trị Demo', '079000000001', '1985-01-10', 'MALE', 'TP. Hồ Chí Minh', 'admin@example.test', '0900000001', 'admin', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000002'), 'STAFF', 'Điều dưỡng trưởng Demo', '079000000002', '1982-03-15', 'FEMALE', 'TP. Hồ Chí Minh', 'headnurse@example.test', '0900000002', 'headnurse', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000003'), 'STAFF', 'Điều dưỡng Demo 101', '079000000003', '1990-06-20', 'FEMALE', 'TP. Hồ Chí Minh', 'nurse101@example.test', '0900000003', 'nurse101', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000004'), 'STAFF', 'Nhân viên Demo 201', '079000000004', '1992-09-11', 'MALE', 'TP. Hồ Chí Minh', 'staff201@example.test', '0900000004', 'staff201', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), 'DOCTOR', 'Bác sĩ Demo Tim mạch', '079000000005', '1978-04-02', 'MALE', 'TP. Hồ Chí Minh', 'doctor101@example.test', '0900000005', 'doctor101', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000006'), 'DOCTOR', 'Bác sĩ Demo Tổng quát', '079000000006', '1980-12-07', 'FEMALE', 'TP. Hồ Chí Minh', 'doctor201@example.test', '0900000006', 'doctor201', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'PATIENT', 'Nguyễn Minh An', '079000000011', '1958-02-14', 'MALE', 'TP. Hồ Chí Minh', 'patient1@example.test', '0910000011', 'patient1', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), 'PATIENT', 'Trần Thu Hà', '079000000012', '1988-07-22', 'FEMALE', 'TP. Hồ Chí Minh', 'patient2@example.test', '0910000012', 'patient2', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), 'PATIENT', 'Lê Quốc Bảo', '079000000013', '1972-11-03', 'MALE', 'TP. Hồ Chí Minh', 'patient3@example.test', '0910000013', 'patient3', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), 'PATIENT', 'Phạm Ngọc Mai', '079000000014', '1995-05-30', 'FEMALE', 'TP. Hồ Chí Minh', 'patient4@example.test', '0910000014', 'patient4', '$2a$12$2UWo6Vg/wu9EFS01kHTKNORgpqbEZNKTcFw78h3bk9vVV3TRW7fBu', 'ACTIVE');

INSERT INTO public.staff (staff_id, clinic_id)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000002'), NULL),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000003'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000101')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000004'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000102'));

INSERT INTO public.doctors (doctor_id, code, specialization, license_num, clinic_id)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), 'BS-DEMO-101', 'Tim mạch', 'LICENSE-DEMO-101', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000101')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000006'), 'BS-DEMO-201', 'Nội tổng quát', 'LICENSE-DEMO-201', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000102'));

INSERT INTO public.patients (patient_id, code, insurance_num)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'BN-DEMO-001', 'BHYT-DEMO-001'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), 'BN-DEMO-002', 'BHYT-DEMO-002'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), 'BN-DEMO-003', 'BHYT-DEMO-003'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), 'BN-DEMO-004', 'BHYT-DEMO-004');

INSERT INTO public.roles (role_id, name, description)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000001'), 'HeadNurse', 'Điều dưỡng trưởng'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000002'), 'Nurse', 'Điều dưỡng'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000003'), 'Staff', 'Nhân viên'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000004'), 'Doctor', 'Bác sĩ'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000005'), 'Patient', 'Bệnh nhân');

INSERT INTO public.user_roles (user_id, role_id)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000002'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000001')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000003'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000002')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000004'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000003')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000004')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000006'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000004')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000005')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000005')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000005')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '50000000-0000-4000-8000-000000000005'));

INSERT INTO public.permissions (permission_id, code, description)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000001'), 'queue_board:view', 'Xem bảng hàng đợi'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000002'), 'queue_board:edit', 'Cập nhật hàng đợi'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000003'), 'queue_board:admin', 'Quản trị hàng đợi'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000004'), 'queue_coord:view', 'Xem điều phối hàng đợi'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000005'), 'queue_coord:edit', 'Điều phối hàng đợi'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000006'), 'queue_coord:admin', 'Quản trị điều phối'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000007'), 'emr:view', 'Xem bệnh án'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000008'), 'emr:create', 'Tạo bệnh án'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000009'), 'emr:edit', 'Sửa bệnh án'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000010'), 'cls:view', 'Xem chỉ định CLS'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000011'), 'cls:create', 'Tạo chỉ định CLS'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000012'), 'cls:edit', 'Sửa chỉ định CLS'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000013'), 'overview:view', 'Xem tổng quan'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000014'), 'analytics:view', 'Xem báo cáo'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000015'), 'analytics:create', 'Tạo báo cáo'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000016'), 'resources:view', 'Xem nguồn lực'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000017'), 'resources:edit', 'Sửa nguồn lực'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000018'), 'accounts:view', 'Xem tài khoản'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000019'), 'accounts:create', 'Tạo tài khoản'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000020'), 'accounts:edit', 'Sửa tài khoản'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000021'), 'accounts:admin', 'Quản trị tài khoản'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000022'), 'roles:view', 'Xem vai trò'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000023'), 'roles:edit', 'Sửa vai trò'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000024'), 'roles:admin', 'Quản trị vai trò'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000025'), 'config:view', 'Xem cấu hình'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000026'), 'config:create', 'Tạo cấu hình'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000027'), 'config:edit', 'Sửa cấu hình'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000028'), 'config:admin', 'Quản trị cấu hình'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '51000000-0000-4000-8000-000000000029'), 'audit:view', 'Xem nhật ký');

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM (VALUES
  ('HeadNurse', 'queue_board:view'), ('HeadNurse', 'queue_board:edit'), ('HeadNurse', 'queue_board:admin'),
  ('HeadNurse', 'queue_coord:view'), ('HeadNurse', 'queue_coord:edit'), ('HeadNurse', 'queue_coord:admin'),
  ('HeadNurse', 'overview:view'), ('HeadNurse', 'analytics:view'), ('HeadNurse', 'resources:view'), ('HeadNurse', 'config:view'),
  ('Nurse', 'queue_board:view'), ('Nurse', 'queue_board:edit'), ('Nurse', 'queue_coord:view'),
  ('Staff', 'queue_board:view'), ('Staff', 'queue_coord:view'),
  ('Doctor', 'queue_board:view'), ('Doctor', 'emr:view'), ('Doctor', 'emr:create'), ('Doctor', 'emr:edit'),
  ('Doctor', 'cls:view'), ('Doctor', 'cls:create'), ('Doctor', 'cls:edit')
) AS assignment(role_name, permission_code)
JOIN public.roles r ON r.name = assignment.role_name
JOIN public.permissions p ON p.code = assignment.permission_code;

INSERT INTO public.role_permission_settings (role_id)
SELECT role_id FROM public.roles WHERE name IN ('HeadNurse', 'Nurse', 'Staff', 'Doctor', 'Patient');

INSERT INTO public.staff_schedules (staff_id, clinic_id, work_date, starts_at, ends_at, status, created_by)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000003'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000101'), (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, '07:30', '16:30', 'SCHEDULED', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000001')),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000004'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000102'), (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, '07:30', '16:30', 'SCHEDULED', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000001'));

INSERT INTO public.patient_guardians (guardian_user_id, patient_id, relationship, is_primary)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'Con', true);

INSERT INTO public.user_preferences (user_id, queue_notifications)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), true),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), true),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), false),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), true);

INSERT INTO public.queues (queue_id, queue_date, clinic_id, status, last_ticket_seq)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000101'), (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000101'), 'OPEN', 2),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000102'), (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000102'), 'OPEN', 1),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000103'), ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 1), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000101'), 'CLOSED', 1),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000104'), (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000103'), 'OPEN', 1),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000105'), (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '20000000-0000-4000-8000-000000000104'), 'OPEN', 1);

INSERT INTO public.appointments (apm_id, scheduled_at, note, patient_id, doctor_id, booked_by, status)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '61000000-0000-4000-8000-000000000001'), now() + interval '7 days', 'Tái khám Tim mạch', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), 'SCHEDULED');

INSERT INTO public.registrations (reg_id, registered_at, note, apm_id, doctor_id, patient_id, booked_by, status)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000001'), now() - interval '35 minutes', 'Đau ngực và hồi hộp', NULL, (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000002'), now() - interval '20 minutes', 'Khám định kỳ', NULL, (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000003'), now() - interval '12 minutes', 'Đau đầu nhẹ', NULL, (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000006'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000004'), now() - interval '1 day', 'Tái khám sau điều trị', NULL, (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), 'ACTIVE'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000006'), now() - interval '1 day', 'Đặt lịch tái khám', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '61000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), 'ACTIVE');

INSERT INTO public.service_requests
  (service_req_id, reg_id, patient_id, service_type_id, category, ordered_by, ordered_at, status)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000001'), 'CONSULTATION', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), now() - interval '35 minutes', 'IN_PROGRESS'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000002'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000005'), 'IMAGING', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), now() - interval '25 minutes', 'COMPLETED'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000003'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000004'), 'LAB', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), now() - interval '15 minutes', 'IN_PROGRESS'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000004'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000002'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000001'), 'CONSULTATION', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), now() - interval '20 minutes', 'ORDERED'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000003'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000002'), 'CONSULTATION', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000006'), now() - interval '12 minutes', 'IN_PROGRESS'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000006'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000004'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000001'), 'CONSULTATION', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), now() - interval '1 day', 'COMPLETED'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000007'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000004'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000003'), 'LAB', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), now() - interval '1 day', 'COMPLETED'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000008'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000006'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000001'), 'CONSULTATION', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), now() - interval '1 day', 'ORDERED'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000009'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '62000000-0000-4000-8000-000000000002'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '30000000-0000-4000-8000-000000000006'), 'IMAGING', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000006'), now() - interval '5 minutes', 'ORDERED');

INSERT INTO public.medical_records
  (medical_record_id, service_req_id, patient_id, category, doctor_id, chief_complaint, examination_note, diagnosis_text)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '64000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'CONSULTATION', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), 'Đau tức ngực trái khi gắng sức, hồi hộp từng cơn.', 'Tỉnh táo, tim nhịp đều, phổi thông khí tốt. Mạch 88 lần/phút, huyết áp 145/90 mmHg.', 'Theo dõi đau thắt ngực ổn định; tăng huyết áp'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '64000000-0000-4000-8000-000000000002'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000006'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), 'CONSULTATION', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), 'Tái khám, hiện ít hồi hộp hơn.', 'Sinh hiệu ổn định, không khó thở, không phù ngoại biên.', 'Tăng huyết áp đang theo dõi'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '64000000-0000-4000-8000-000000000003'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), 'CONSULTATION', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000006'), 'Đau đầu nhẹ từ sáng.', 'Tỉnh, tiếp xúc tốt, không dấu thần kinh khu trú.', 'Đau đầu chưa rõ nguyên nhân');

INSERT INTO public.lab_results
  (lab_result_id, service_req_id, patient_id, category, performed_by, result_summary, result_detail, result_at)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '65000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000002'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'IMAGING', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), 'Điện tâm đồ: nhịp xoang đều, chưa ghi nhận biến đổi ST cấp.', '{"text":"Nhịp xoang đều, tần số 82 lần/phút. Khoảng PR và QRS trong giới hạn tham chiếu."}'::jsonb, now() - interval '5 minutes'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '65000000-0000-4000-8000-000000000002'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000007'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), 'LAB', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), 'Tổng phân tích tế bào máu trong giới hạn tham chiếu.', '{"text":"Hemoglobin 138 g/L; bạch cầu 6.8 G/L; tiểu cầu 245 G/L."}'::jsonb, now() - interval '1 day');

INSERT INTO public.queue_entries
  (q_entry_id, queue_id, service_req_id, patient_id, display_name, ticket_num, priority, status, check_in_at, called_at, started_at, completed_at)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000101'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000001'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'Nguyễn Minh An', 'TM001', 0, 'IN_SERVICE', now() - interval '35 minutes', now() - interval '30 minutes', now() - interval '28 minutes', NULL),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000002'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000101'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000004'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), 'Trần Thu Hà', 'TM002', 0, 'WAITING', now() - interval '20 minutes', NULL, NULL, NULL),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000003'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000102'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000013'), 'Lê Quốc Bảo', 'KQ001', 0, 'CALLED', now() - interval '12 minutes', now() - interval '2 minutes', NULL, NULL),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000004'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000103'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000006'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000014'), 'Phạm Ngọc Mai', 'TM001', 0, 'COMPLETED', now() - interval '1 day', now() - interval '1 day' + interval '5 minutes', now() - interval '1 day' + interval '7 minutes', now() - interval '1 day' + interval '25 minutes'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000005'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000104'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000003'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'Nguyễn Minh An', 'XN001', 0, 'WAITING', now() - interval '15 minutes', NULL, NULL, NULL),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000006'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000105'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '63000000-0000-4000-8000-000000000009'), (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), 'Trần Thu Hà', 'CDHA001', 0, 'WAITING', now() - interval '5 minutes', NULL, NULL, NULL);

INSERT INTO public.queue_entry_clinical_states (q_entry_id, state, updated_by)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000001'), 'WAITING_FOR_CLS', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'));

INSERT INTO public.queue_entry_status_histories (q_entry_id, from_status, status, changed_at, changed_by, note)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000001'), 'CALLED', 'IN_SERVICE', now() - interval '28 minutes', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), 'Bắt đầu khám'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000002'), NULL, 'WAITING', now() - interval '20 minutes', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), 'Đăng ký khám'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000003'), 'WAITING', 'CALLED', now() - interval '2 minutes', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000004'), 'Mời vào phòng'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000004'), 'IN_SERVICE', 'COMPLETED', now() - interval '1 day' + interval '25 minutes', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000005'), 'Hoàn tất khám'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000005'), NULL, 'WAITING', now() - interval '15 minutes', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000011'), 'Đăng ký xét nghiệm demo'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '66000000-0000-4000-8000-000000000006'), NULL, 'WAITING', now() - interval '5 minutes', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000012'), 'Đăng ký chẩn đoán hình ảnh demo');

INSERT INTO public.queue_status_histories (queue_id, status, changed_by, note)
VALUES
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000101'), 'OPEN', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000001'), 'Hàng đợi demo hôm nay'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000102'), 'OPEN', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000001'), 'Hàng đợi demo hôm nay'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000103'), 'CLOSED', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000001'), 'Hàng đợi demo ngày trước'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000104'), 'OPEN', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000001'), 'Hàng đợi phòng Xét nghiệm demo'),
  ((SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '60000000-0000-4000-8000-000000000105'), 'OPEN', (SELECT generated_id FROM pg_temp.seed_uuid_map WHERE seed_key = '40000000-0000-4000-8000-000000000001'), 'Hàng đợi phòng Chẩn đoán hình ảnh demo');

COMMIT;

-- Demo logins (same password for every account: Hospital123!):
-- Staff Web: admin, headnurse, nurse101, staff201, doctor101, doctor201
-- Patient App: patient1, patient2, patient3, patient4
