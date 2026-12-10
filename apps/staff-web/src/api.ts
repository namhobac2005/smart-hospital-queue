import type { Room, User } from "./data";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api";
const TOKEN_KEY = "hospital.staff.token";

type ApiUser = {
  user_id: string;
  username: string | null;
  full_name?: string;
  fullName?: string;
  role: string;
  email: string | null;
  phone_num?: string | null;
  phone?: string;
  clinic_id?: string | null;
  room?: string | null;
  status?: string;
  created_at?: string;
  createdAt?: string;
  patient_code?: string | null;
  patientCode?: string;
  doctor_code?: string | null;
  doctorCode?: string;
  license_num?: string | null;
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

function mapRole(value: string): User["role"] {
  const role = value.toLowerCase();
  if (role === "admin" || role === "headnurse" || role === "nurse" || role === "staff" || role === "doctor" || role === "patient") {
    return role;
  }
  throw new Error(`Vai trò tài khoản không hợp lệ: ${value}`);
}

function mapUser(user: ApiUser): User {
  return {
    username: user.username || user.user_id,
    id: user.user_id,
    password: "",
    fullName: user.full_name ?? user.fullName ?? user.username ?? user.user_id,
    role: mapRole(user.role),
    room: user.clinic_id ?? user.room ?? null,
    status: !user.status || user.status === "ACTIVE" || user.status === "active" ? "active" : user.status === "PENDING" || user.status === "pending" ? "pending" : "locked",
    email: user.email || "",
    phone: user.phone_num || user.phone || "",
    patientCode: user.patient_code || user.patientCode || undefined,
    doctorCode: user.doctor_code || user.doctorCode || undefined,
    licenseNum: user.license_num || undefined,
    createdAt: user.created_at || user.createdAt || undefined,
  };
}

export async function login(username: string, password: string) {
  const result = await request<{ token: string; user: ApiUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  if (result.user.role === "patient") throw new Error("Vui lòng đăng nhập bằng ứng dụng bệnh nhân");
  localStorage.setItem(TOKEN_KEY, result.token);
  return mapUser(result.user);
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

export function activateAccount(token: string, password: string) {
  return request<{ message: string }>("/auth/activate", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export function getCurrentUser() {
  return request<{ user: ApiUser }>("/auth/me").then(({ user }) => mapUser(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
}

export function getWorkspace() {
  return request<Room[]>("/staff/workspace");
}

export function getStaffUsers() {
  return request<ApiUser[]>("/staff/users").then((users) => users.map(mapUser));
}

export function saveStaffUser(user: User, originalUsername?: string) {
  return request("/staff/users", {
    method: originalUsername ? "PATCH" : "POST",
    body: JSON.stringify({
      original_username: originalUsername,
      username: user.username,
      full_name: user.fullName,
      email: user.email,
      phone_num: user.phone,
      role: user.role,
      clinic_id: user.room,
      patient_code: user.patientCode,
      doctor_code: user.doctorCode,
      license_num: user.licenseNum,
    }),
  });
}

export function setStaffUserStatus(userId: string, status: "ACTIVE" | "INACTIVE", reason: string) {
  return request(`/staff/users/${userId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, reason }),
  });
}

export function requestStaffCredentialReset(userId: string, channel: "email" | "sms", revoke: boolean) {
  return request(`/staff/users/${userId}/credential-reset`, {
    method: "POST",
    body: JSON.stringify({ channel, revoke_sessions: revoke }),
  });
}

export function setQueueStatus(queueId: string, status: "OPEN" | "PAUSED" | "CLOSED") {
  return request(`/queues/${queueId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function updateEntry(entryId: string, action: "call" | "start" | "complete" | "skip" | "cancel" | "requeue" | "recall") {
  return request(`/queue-entries/${entryId}/${action}`, { method: "POST" });
}

export type PriorityReason = "ELDERLY" | "PREGNANT" | "CHILD" | "STAFF";

export function callNext(queueId: string) {
  return request<{ q_entry_id: string; ticket_num: string; display_name: string }>(
    `/queues/${queueId}/call-next`,
    { method: "POST" },
  );
}

export function autoCallNext(queueId: string) {
  return request<{ q_entry_id: string; ticket_num: string; display_name: string }>(
    `/queues/${queueId}/auto-call-next`,
    { method: "POST" },
  );
}

export function transferQueueEntry(entryId: string, clinicId: string, serviceTypeId: string) {
  return request<{ q_entry_id: string; ticket_num: string; display_name: string }>(`/queue-entries/${entryId}/transfer`, {
    method: "POST",
    body: JSON.stringify({ clinic_id: clinicId, service_type_id: serviceTypeId }),
  });
}

export type TransferClinic = {
  clinic_id: string;
  clinic_name: string;
  department_name: string;
  location: string | null;
  services: { service_type_id: string; service_name: string; category: string }[];
};

export function getTransferClinics() {
  return request<TransferClinic[]>("/check-in-options");
}

export function getDiagnosticServices() {
  return request<{
    service_type_id: string;
    type: "LAB" | "IMAGING";
    name: string;
    room: string;
  }[]>("/staff/diagnostic-services");
}

export function createServiceRequest(entryId: string, serviceTypeId: string) {
  return request<{
    id: string;
    service_type_id: string;
    type: "LAB" | "IMAGING";
    name: string;
    room: string;
    location: string | null;
    q_entry_id: string;
    ticket_num: string;
    ordered_at: string;
    status: string;
  }>(`/queue-entries/${entryId}/service-requests`, {
    method: "POST",
    body: JSON.stringify({ service_type_id: serviceTypeId }),
  });
}

export function cancelServiceRequest(orderId: string) {
  return request<void>(`/queue-entries/orders/${orderId}`, { method: "DELETE" });
}

export function waitForClinicalResults(entryId: string) {
  return request(`/queue-entries/${entryId}/wait-for-results`, { method: "POST" });
}

export function saveServiceResult(orderId: string, summary: string, detail: string) {
  return request(`/queue-entries/orders/${orderId}/result`, {
    method: "PUT",
    body: JSON.stringify({ result_summary: summary, result_detail: detail }),
  });
}

export function recallPatient(entryId: string) {
  return request(`/queue-entries/${entryId}/recall`, { method: "POST" });
}

export function prioritizeEntry(entryId: string, reason: PriorityReason = "STAFF") {
  return request(`/queue-entries/${entryId}/priority`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function saveMedicalRecord(
  entryId: string,
  record: { chiefComplaint: string; examinationNote: string; diagnosisText: string },
) {
  return request(`/queue-entries/${entryId}/record`, {
    method: "PUT",
    body: JSON.stringify(record),
  });
}

export type AdminConfiguration = {
  departments: { dept_id: string; code: string; name: string; description: string | null }[];
  clinics: {
    clinic_id: string;
    code: string;
    name: string;
    location: string | null;
    status: string;
    dept_id: string;
    department_name: string;
    max_queue: number;
    max_wait_minutes: number;
    doctor_names: string;
    service_ids: string[];
  }[];
  services: {
    service_type_id: string;
    code: string;
    name: string;
    category: string;
    estimated_duration_time: number;
  }[];
};

export function getAdminConfiguration() {
  return request<AdminConfiguration>("/admin/configuration");
}

export function saveAdminClinic(
  clinicId: string,
  configuration: { status: "ACTIVE" | "INACTIVE"; service_ids: string[]; max_queue: number; max_wait_minutes: number },
) {
  return request(`/admin/clinics/${clinicId}`, {
    method: "PUT",
    body: JSON.stringify(configuration),
  });
}

export function createAdminDepartment(payload: { code: string; name: string; description?: string }) {
  return request<{ dept_id: string; code: string; name: string }>("/admin/departments", { method: "POST", body: JSON.stringify(payload) });
}

export function createAdminClinic(payload: { code: string; name: string; dept_id: string; location?: string }) {
  return request<{ clinic_id: string; code: string; name: string; dept_id: string }>("/admin/clinics", { method: "POST", body: JSON.stringify(payload) });
}

export function createAdminService(payload: {
  code: string;
  name: string;
  category: string;
  estimated_duration_time: number;
}) {
  return request<{ service_type_id: string; code: string; name: string; category: string; estimated_duration_time: number }>("/admin/service-types", { method: "POST", body: JSON.stringify(payload) });
}

export function getAdminRoles() {
  return request<{ id: string; name: string; description: string | null; permissions: string[] }[]>("/admin/roles");
}

export function saveAdminRolePermissions(roleId: string, permissions: string[]) {
  return request<void>(`/admin/roles/${roleId}/permissions`, {
    method: "PUT",
    body: JSON.stringify({ permissions }),
  });
}

export function getAdminAudit(days: number, action = "all", query = "") {
  const params = new URLSearchParams({ days: String(days), limit: "200" });
  if (action !== "all") params.set("action", action);
  if (query.trim()) params.set("q", query.trim());
  return request<{
    id: string;
    ts: string;
    actor: string;
    actorRole: string;
    action: string;
    entityType: string;
    entity: string;
    details: string;
    changes: { field: string; before: string; after: string }[];
    ip: string;
  }[]>(`/admin/audit?${params}`);
}

export function getAdminAnalytics(days: number, clinicId = "", serviceTypeId = "") {
  const params = new URLSearchParams({ days: String(days) });
  if (clinicId) params.set("clinic_id", clinicId);
  if (serviceTypeId) params.set("service_type_id", serviceTypeId);
  return request<{
    arrivals: number;
    completed: number;
    skipped: number;
    cancelled: number;
    waiting: number;
    serving: number;
    avg_wait: number | null;
    median_wait: number | null;
    clinics: { clinic_id: string; clinic_name: string; arrivals: number; waiting: number; serving: number; completed: number; skipped: number; cancelled: number }[];
    timeline: { label: string; arrivals: number; completed: number }[];
    updated_at: string;
  }>(`/admin/analytics?${params}`);
}

export type AdminSchedule = {
  schedule_id: string;
  staff_id: string;
  full_name: string;
  username: string;
  clinic_id: string;
  clinic_name: string;
  work_date: string;
  starts_at: string;
  ends_at: string;
  status: string;
};

export function getAdminSchedules(date: string, clinicId = "") {
  const params = new URLSearchParams({ date });
  if (clinicId) params.set("clinic_id", clinicId);
  return request<AdminSchedule[]>(`/admin/schedules?${params}`);
}

export function createAdminSchedule(payload: {
  staff_id: string;
  clinic_id: string;
  work_date: string;
  starts_at: string;
  ends_at: string;
}) {
  return request("/admin/schedules", { method: "POST", body: JSON.stringify(payload) });
}

export function deleteAdminSchedule(scheduleId: string) {
  return request<void>(`/admin/schedules/${scheduleId}`, { method: "DELETE" });
}
