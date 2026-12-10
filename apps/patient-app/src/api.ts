const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";
const TOKEN_KEY = "hospital.patient.token";

export type PatientRecord = {
  patient_id: string;
  code: string;
  insurance_num: string | null;
  full_name: string;
  dob: string | null;
  gender: string | null;
  national_id: string | null;
  phone_num: string | null;
  relationship: string;
};

export type PatientProfile = {
  user_id: string;
  username: string | null;
  full_name: string;
  role: string;
  people?: PatientRecord[];
};

export type DoctorOption = {
  doctor_id: string;
  full_name: string;
  specialization: string | null;
  dept_id: string;
  department_name: string;
  clinic_id: string;
  clinic_name: string;
  location: string | null;
};

export type CheckInService = {
  service_type_id: string;
  service_name: string;
  category: string;
};

export type CheckInClinic = {
  clinic_id: string;
  clinic_name: string;
  department_name: string;
  location: string | null;
  services: CheckInService[];
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || `Yêu cầu thất bại (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function login(username: string, password: string) {
  const result = await request<{ token: string; user: PatientProfile }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  if (result.user.role !== "patient") throw new Error("Tài khoản không phải tài khoản bệnh nhân");
  localStorage.setItem(TOKEN_KEY, result.token);
  return result.user;
}

export function requestPasswordReset(identifier: string) {
  return request<{ message: string }>("/auth/password-reset/request", {
    method: "POST",
    body: JSON.stringify({ identifier }),
  });
}

export function completePasswordReset(token: string, password: string) {
  return request<{ message: string }>("/auth/password-reset/complete", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export async function registerPatient(payload: {
  patientCode: string;
  nationalId: string;
  username: string;
  email?: string;
  phone?: string;
  password: string;
}) {
  const result = await request<{ token: string; user: PatientProfile }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  localStorage.setItem(TOKEN_KEY, result.token);
  return result.user;
}

export function getCurrentUser() {
  return request<{ user: PatientProfile }>("/auth/me").then((result) => result.user);
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
}

export function getTickets(patientId: string) {
  return request<TicketRecord[]>(`/patients/${patientId}/tickets`);
}

export function getAppointments(patientId: string) {
  return request<AppointmentRecord[]>(`/patients/${patientId}/appointments`);
}

export function getDoctors() {
  return request<DoctorOption[]>("/doctors");
}

export function getCheckInOptions() {
  return request<CheckInClinic[]>("/check-in-options");
}

export function checkIn(patientId: string, clinicId: string, serviceTypeId: string) {
  return request(`/patients/${patientId}/tickets`, {
    method: "POST",
    body: JSON.stringify({ clinic_id: clinicId, service_type_id: serviceTypeId }),
  });
}

export function cancelTicket(patientId: string, ticketId: string) {
  return request<void>(`/patients/${patientId}/tickets/${ticketId}`, { method: "DELETE" });
}

export function cancelAppointment(patientId: string, appointmentId: string) {
  return request<void>(`/patients/${patientId}/appointments/${appointmentId}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "CANCELLED" }),
  });
}

export function createAppointment(
  patientId: string,
  payload: { doctor_id: string; scheduled_at: string; note?: string },
) {
  return request<AppointmentRecord>(`/patients/${patientId}/appointments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type TicketRecord = {
  q_entry_id: string;
  ticket_num: string;
  status: string;
  can_cancel: boolean;
  category: string;
  priority_reason: "ELDERLY" | "PREGNANT" | "CHILD" | "STAFF" | null;
  clinic_name: string;
  location: string | null;
  service_name: string;
  people_ahead: number;
  started_at: string | null;
  completed_at: string | null;
  flow: TicketFlowStep[];
};

export type TicketFlowStep = {
  id: string;
  label: string;
  type: "CLINICAL" | "CLS";
  status: "WAITING" | "CALLED" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED" | "CANCELLED";
  ticket_num: string | null;
  room_name: string | null;
  room_location: string | null;
  ordered_at: string;
  started_at: string | null;
  completed_at: string | null;
  result_at: string | null;
};

export type AppointmentRecord = {
  apm_id: string;
  doctor_id: string;
  scheduled_at: string;
  status: string;
  note: string | null;
  doctor_name: string;
  specialization: string | null;
  department_name: string;
  clinic_name: string;
  location: string | null;
};

export type LabResultRecord = {
  id: string;
  service_name: string;
  category: string;
  summary: string | null;
  detail: unknown;
  result_at: string | null;
};

export type VisitRecord = {
  id: string;
  visit_at: string;
  intake_note: string | null;
  doctor_id: string;
  doctor_name: string;
  specialization: string | null;
  clinic_name: string;
  chief_complaint: string | null;
  examination_note: string | null;
  diagnosis_text: string | null;
  services: string[];
  results: LabResultRecord[];
};

export function getVisits(patientId: string) {
  return request<VisitRecord[]>(`/patients/${patientId}/visits`);
}

export type GuardianOtp = { otp_id: string; expires_at: string; masked_phone: string };

export function requestGuardianOtp(payload: {
  full_name: string;
  national_id: string;
  insurance_num: string;
  phone_num: string;
  relationship: string;
}) {
  return request<GuardianOtp>("/patient-guardians/otp", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function verifyGuardianOtp(otpId: string, code: string) {
  return request<{ patient_id: string }>(`/patient-guardians/otp/${otpId}/verify`, {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function unlinkGuardian(patientId: string) {
  return request<void>(`/patient-guardians/${patientId}`, { method: "DELETE" });
}

export function getNotificationPreference() {
  return request<{ queue_notifications: boolean }>("/patient-guardians/preferences");
}

export function setNotificationPreference(queueNotifications: boolean) {
  return request<{ queue_notifications: boolean }>("/patient-guardians/preferences", {
    method: "PUT",
    body: JSON.stringify({ queue_notifications: queueNotifications }),
  });
}

export function changePassword(currentPassword: string, newPassword: string) {
  return request<{ message: string }>("/auth/password/change", {
    method: "POST",
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
}
