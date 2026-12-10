CREATE TABLE IF NOT EXISTS clinic_settings (
  clinic_id uuid PRIMARY KEY REFERENCES clinics(clinic_id),
  max_queue integer NOT NULL DEFAULT 15 CHECK (max_queue > 0),
  max_wait_minutes integer NOT NULL DEFAULT 30 CHECK (max_wait_minutes > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(user_id),
  queue_notifications boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS role_permission_settings (
  role_id uuid PRIMARY KEY REFERENCES roles(role_id) ON DELETE CASCADE,
  configured_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS patient_guardian_otps (
  otp_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guardian_user_id uuid NOT NULL REFERENCES users(user_id),
  patient_id uuid NOT NULL REFERENCES patients(patient_id),
  relationship varchar(20) NOT NULL,
  phone_num varchar(20) NOT NULL,
  code_hash varchar(64) NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_guardian_otps_owner ON patient_guardian_otps(guardian_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(user_id),
  token_hash varchar(64) NOT NULL UNIQUE,
  purpose varchar(20) NOT NULL DEFAULT 'password_reset',
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  revoke_sessions boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_password_reset_user ON password_reset_tokens(user_id, created_at DESC);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;

CREATE TABLE IF NOT EXISTS staff_schedules (
  schedule_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff(staff_id),
  clinic_id uuid NOT NULL REFERENCES clinics(clinic_id),
  work_date date NOT NULL,
  starts_at time NOT NULL,
  ends_at time NOT NULL,
  status varchar(15) NOT NULL DEFAULT 'SCHEDULED',
  created_by uuid REFERENCES users(user_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  UNIQUE (staff_id, work_date, starts_at)
);
CREATE INDEX IF NOT EXISTS idx_staff_schedules_date_clinic ON staff_schedules(work_date, clinic_id);

CREATE TABLE IF NOT EXISTS queue_entry_clinical_states (
  q_entry_id uuid PRIMARY KEY REFERENCES queue_entries(q_entry_id) ON DELETE CASCADE,
  state varchar(30) NOT NULL CHECK (state IN ('WAITING_FOR_CLS')),
  updated_by uuid NOT NULL REFERENCES users(user_id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
