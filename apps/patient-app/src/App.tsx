import { useCallback, useEffect, useRef, useState } from "react";
import { BatteryFull, CalendarPlus, ClipboardList, House, Signal, UserRound, Wifi } from "lucide-react";
import {
  THEMES,
  THEME_ORDER,
  themeVars,
  ticketLabel,
  type Appointment,
  type Lab,
  type Person,
  type Queue,
  type Visit,
} from "./data";
import {
  cancelAppointment,
  cancelTicket,
  changePassword,
  checkIn,
  clearSession,
  createAppointment,
  getAppointments,
  getCheckInOptions,
  getCurrentUser,
  getDoctors,
  getTickets,
  getVisits,
  requestGuardianOtp,
  unlinkGuardian,
  verifyGuardianOtp,
  type AppointmentRecord,
  type CheckInClinic,
  type DoctorOption,
  type PatientProfile,
  type PatientRecord,
  type TicketRecord,
  type VisitRecord,
} from "./api";
import { Toast, cx } from "./ui";
import Login from "./screens/Login";
import Home from "./screens/Home";
import History from "./screens/History";
import HistoryDetail from "./screens/HistoryDetail";
import Profile from "./screens/Profile";
import Booking, { type BookingPayload } from "./screens/Booking";
import type { NewRelative } from "./screens/AddRelativeSheet";

type Tab = "home" | "booking" | "history" | "profile";
const TABS: { id: Tab; label: string; Icon: typeof House }[] = [
  { id: "home", label: "Trang chủ", Icon: House },
  { id: "booking", label: "Đặt lịch", Icon: CalendarPlus },
  { id: "history", label: "Lịch sử", Icon: ClipboardList },
  { id: "profile", label: "Hồ sơ", Icon: UserRound },
];

function dateLabel(value: string | null) {
  if (!value) return "Chưa cập nhật";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa cập nhật";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function mapPerson(record: PatientRecord, index: number): Person {
  const dob = dateLabel(record.dob);
  const birth = record.dob ? new Date(record.dob) : null;
  const age = birth && !Number.isNaN(birth.getTime())
    ? Math.max(0, new Date().getFullYear() - birth.getUTCFullYear())
    : 0;
  return {
    id: record.patient_id,
    name: record.full_name,
    shortName: record.full_name,
    relation: record.relationship === "SELF" ? "Bản thân" : record.relationship,
    dob,
    age,
    gender: record.gender || "—",
    mrn: record.code,
    bhyt: record.insurance_num || "Chưa cập nhật",
    cccd: record.national_id || "Chưa cập nhật",
    phone: record.phone_num || "Chưa cập nhật",
    theme: THEME_ORDER[index % THEME_ORDER.length],
  };
}

function mapTicket(record: TicketRecord): Queue {
  const match = record.ticket_num.match(/^(\D*)(\d+)$/);
  const ticketNo = match ? Number(match[2]) : Number.parseInt(record.ticket_num, 10) || 0;
  const status = record.status === "IN_SERVICE"
    ? "in_service"
    : record.status === "CALLED"
      ? "called"
      : record.status === "COMPLETED"
        ? "completed"
      : undefined;
  return {
    id: record.q_entry_id,
    prefix: match?.[1] || "STT",
    ticketNo,
    currentNo: Math.max(0, ticketNo - record.people_ahead),
    ahead: record.people_ahead,
    service: record.service_name,
    room: record.clinic_name,
    floor: record.location || "Vị trí chưa cập nhật",
    priorityReason: record.priority_reason ?? undefined,
    canCancel: record.can_cancel,
    flow: record.flow.map((step) => {
      const match = step.ticket_num?.match(/(\d+)$/);
      return {
        id: step.id,
        label: step.label,
        type: step.type,
        status: step.status,
        ticketNo: match ? Number(match[1]) : undefined,
        room: step.room_name ?? undefined,
        location: step.room_location ?? undefined,
        orderedAt: step.ordered_at,
        startedAt: step.started_at ?? undefined,
        completedAt: step.completed_at ?? undefined,
        resultAt: step.result_at ?? undefined,
      };
    }),
    pace: 0,
    status,
  };
}

function mapAppointment(record: AppointmentRecord): Appointment {
  const date = new Date(record.scheduled_at);
  const slot = Number.isNaN(date.getTime())
    ? record.scheduled_at
    : `${new Intl.DateTimeFormat("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(date)} · ${new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(date)}`;
  return {
    id: record.apm_id,
    personId: "",
    doctorId: record.doctor_id,
    doctorName: record.doctor_name,
    doctorTitle: record.specialization || "Bác sĩ",
    department: record.department_name,
    slot,
    room: record.clinic_name,
    status: record.status === "CANCELLED" ? "cancelled" : "upcoming",
  };
}

function mapVisit(record: VisitRecord): Visit {
  const date = new Date(record.visit_at);
  const validDate = !Number.isNaN(date.getTime());
  const labs = record.results.map((result) => {
    const category = result.category.toLowerCase();
    const name = result.service_name.toLowerCase();
    const kind: Lab["kind"] = category.includes("xray") || category.includes("x_ray") || /x.quang|chụp/.test(name)
      ? "xray"
      : category.includes("ultrasound") || category.includes("imaging") || /siêu âm/.test(name)
        ? "ultrasound"
        : category.includes("ecg") || category.includes("cardio") || /điện tâm đồ/.test(name)
          ? "ecg"
          : category.includes("lab") || /xét nghiệm|máu/.test(name)
            ? "blood"
            : "other";
    return {
      id: result.id,
      name: result.service_name,
      kind,
      summary: result.summary || "Đã có kết quả",
      normal: undefined,
      rows: [],
      detail: result.detail,
    };
  });
  const diagnosis = record.diagnosis_text || record.chief_complaint ||
    record.services.join(", ") || "Lần khám hoàn tất";
  const dateParts = validDate
    ? new Intl.DateTimeFormat("en-CA", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "Asia/Ho_Chi_Minh",
      }).formatToParts(date)
    : [];
  const datePart = (type: string) => dateParts.find((part) => part.type === type)?.value ?? "";
  return {
    id: record.id,
    date: validDate
      ? new Intl.DateTimeFormat("vi-VN", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          timeZone: "Asia/Ho_Chi_Minh",
        }).format(date)
      : "Chưa cập nhật",
    time: validDate
      ? new Intl.DateTimeFormat("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
          timeZone: "Asia/Ho_Chi_Minh",
        }).format(date)
      : "—",
    iso: validDate ? `${datePart("year")}-${datePart("month")}-${datePart("day")}` : "",
    department: record.clinic_name,
    diagnosis,
    icd: "",
    doctorId: record.doctor_id,
    doctorName: record.doctor_name,
    doctorTitle: record.specialization || "Bác sĩ",
    fee: 0,
    symptoms: record.chief_complaint ? [record.chief_complaint] : [],
    conclusion: record.diagnosis_text || "",
    note: record.examination_note || "",
    intakeNote: record.intake_note || undefined,
    labs,
  };
}

function StatusBar() {
  return (
    <div className="relative hidden h-11 shrink-0 items-center justify-between bg-transparent px-7 text-[15px] font-semibold text-ink sm:flex" aria-hidden="true">
      <span className="tabular">{new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(new Date())}</span>
      <span className="absolute top-2 left-1/2 h-7 w-28 -translate-x-1/2 rounded-full bg-ink" />
      <span className="flex items-center gap-1.5">
        <Signal size={16} strokeWidth={2.6} />
        <Wifi size={16} strokeWidth={2.6} />
        <BatteryFull size={22} strokeWidth={2} />
      </span>
    </div>
  );
}

export default function App() {
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [viewId, setViewId] = useState("");
  const [queues, setQueues] = useState<Record<string, Queue[]>>({});
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [visits, setVisits] = useState<Record<string, Visit[]>>({});
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [checkInClinics, setCheckInClinics] = useState<CheckInClinic[]>([]);
  const [tab, setTab] = useState<Tab>("home");
  const [detail, setDetail] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const scroller = useRef<HTMLElement>(null);
  const clearToast = useCallback(() => setToast(null), []);

  const refreshData = useCallback(async (patientIds: string[]) => {
    const [ticketLists, appointmentLists, visitLists, availableDoctors, availableCheckInClinics] = await Promise.all([
      Promise.all(patientIds.map((id) => getTickets(id))),
      Promise.all(patientIds.map((id) => getAppointments(id))),
      Promise.all(patientIds.map((id) => getVisits(id))),
      getDoctors(),
      getCheckInOptions(),
    ]);
    setQueues(Object.fromEntries(patientIds.map((id, index) => [id, ticketLists[index].map(mapTicket)])));
    setAppointments(appointmentLists.flatMap((list, index) =>
      list.map((appointment) => ({ ...mapAppointment(appointment), personId: patientIds[index] })),
    ));
    setVisits(Object.fromEntries(patientIds.map((id, index) => [id, visitLists[index].map(mapVisit)])));
    setDoctors(availableDoctors);
    setCheckInClinics(availableCheckInClinics);
  }, []);

  const acceptProfile = useCallback(async (nextProfile: PatientProfile) => {
    const records = nextProfile.people ?? [];
    const mappedPeople = records.map(mapPerson);
    if (!mappedPeople.length) throw new Error("Tài khoản chưa có hồ sơ bệnh nhân");
    setProfile(nextProfile);
    setPeople(mappedPeople);
    setViewId(mappedPeople[0].id);
    try {
      await refreshData(mappedPeople.map((person) => person.id));
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Không thể tải dữ liệu bệnh nhân");
    }
  }, [refreshData]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "reset" && params.has("token")) {
      clearSession();
      setCheckingSession(false);
      return;
    }
    if (!localStorage.getItem("hospital.patient.token")) {
      setCheckingSession(false);
      return;
    }
    getCurrentUser()
      .then(acceptProfile)
      .catch(() => clearSession())
      .finally(() => setCheckingSession(false));
  }, [acceptProfile]);

  useEffect(() => {
    if (!profile || !people.length) return;
    const refresh = () => refreshData(people.map((person) => person.id)).catch((error: unknown) => {
      setToast(error instanceof Error ? error.message : "Không thể cập nhật dữ liệu");
    });
    const timer = window.setInterval(refresh, 10000);
    return () => window.clearInterval(timer);
  }, [profile, people, refreshData]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [tab, detail, profile]);

  const person = people.find((item) => item.id === viewId) ?? people[0];
  const currentAppointments = appointments.filter((appointment) => appointment.personId === viewId);
  const currentVisits = visits[viewId] ?? [];
  const selectedVisit = currentVisits.find((visit) => visit.id === detail);

  const handleCancelTicket = async (id: string) => {
    if (!person) return;
    try {
      await cancelTicket(person.id, id);
      await refreshData(people.map((item) => item.id));
      setToast("Đã hủy lượt khám");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Không thể hủy lượt khám");
    }
  };

  const handleCancelAppointment = async (id: string) => {
    if (!person) return;
    try {
      await cancelAppointment(person.id, id);
      await refreshData(people.map((item) => item.id));
      setToast("Đã hủy lịch khám");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Không thể hủy lịch khám");
    }
  };

  const handleBook = async (payload: BookingPayload) => {
    if (!person) throw new Error("Không tìm thấy hồ sơ bệnh nhân");
    await createAppointment(person.id, {
      doctor_id: payload.doctorId,
      scheduled_at: payload.scheduledAt,
      note: payload.symptomsNote,
    });
    await refreshData(people.map((item) => item.id));
    setToast(`Đã đặt lịch khám cho ${person.name}`);
  };

  const handleCheckIn = async (clinicId: string, serviceTypeId: string) => {
    if (!person) throw new Error("Không tìm thấy hồ sơ bệnh nhân");
    await checkIn(person.id, clinicId, serviceTypeId);
    await refreshData(people.map((item) => item.id));
    setToast(`Đã lấy số khám cho ${person.name}`);
  };

  const handleGuardianOtp = async (relative: NewRelative) => {
    return requestGuardianOtp({
      full_name: relative.name,
      national_id: relative.cccd,
      insurance_num: relative.bhyt,
      phone_num: relative.phone,
      relationship: relative.relation,
    });
  };

  const handleGuardianAdded = async () => {
    const updatedProfile = await getCurrentUser();
    await acceptProfile(updatedProfile);
    setToast("Đã liên kết hồ sơ người thân");
  };

  const handleUnlinkGuardian = async (patientId: string) => {
    await unlinkGuardian(patientId);
    await acceptProfile(await getCurrentUser());
  };

  const logout = () => {
    clearSession();
    setProfile(null);
    setPeople([]);
    setQueues({});
    setAppointments([]);
    setVisits({});
    setViewId("");
    setTab("home");
    setDetail(null);
  };

  const handlePasswordChange = async (current: string, next: string) => {
    await changePassword(current, next);
    logout();
  };

  if (checkingSession) {
    return <div className="grid min-h-screen place-items-center text-ink-2">Đang khôi phục phiên đăng nhập…</div>;
  }

  return (
    <div className="min-h-dvh bg-[radial-gradient(80%_60%_at_50%_0%,#d7eeec_0%,#e7eeee_60%,#dfe7e7_100%)] sm:flex sm:items-center sm:justify-center sm:p-6">
      <div
        style={themeVars(THEMES[person?.theme ?? "blue"])}
        className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-white sm:h-[880px] sm:max-h-[calc(100dvh-48px)] sm:w-[402px] sm:rounded-[56px] sm:border-[11px] sm:border-ink sm:shadow-[0_40px_80px_-30px_rgba(4,47,49,0.55)]"
      >
        <StatusBar />
        <main ref={scroller} className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {!profile || !person ? (
            <Login onLogin={acceptProfile} />
          ) : tab === "home" ? (
            <Home
              account={people[0]}
              person={person}
              people={people}
              queues={queues[viewId] ?? []}
              appointments={currentAppointments}
              checkInClinics={checkInClinics}
              onCheckIn={handleCheckIn}
              onSwitchPerson={setViewId}
              onCancelQueue={(id) => { void handleCancelTicket(id); }}
              onCancelAppt={(id) => { void handleCancelAppointment(id); }}
              onToast={setToast}
              onOpenBooking={() => setTab("booking")}
            />
          ) : tab === "booking" ? (
            <Booking
              person={person}
              doctors={doctors}
              onCreateAppointment={handleBook}
              onGoHome={() => setTab("home")}
            />
          ) : tab === "history" ? (
            detail && selectedVisit ? (
            <HistoryDetail visit={selectedVisit} onBack={() => setDetail(null)} />
            ) : (
              <History
                person={person}
                visits={currentVisits}
                onOpen={setDetail}
                onBook={() => setTab("booking")}
              />
            )
          ) : (
            <Profile
              account={people[0]}
              person={person}
              people={people}
              onSwitch={setViewId}
              onAdd={handleGuardianAdded}
              onRequestOtp={handleGuardianOtp}
              onVerifyOtp={async (otpId, code) => { await verifyGuardianOtp(otpId, code); }}
              onUnlink={handleUnlinkGuardian}
              onChangePassword={handlePasswordChange}
              canManageRelatives
              onLogout={logout}
              onToast={setToast}
            />
          )}
        </main>
        {profile && (
          <nav
            aria-label="Điều hướng chính"
            className="shrink-0 border-t border-line/70 bg-white px-3 pt-1.5 pb-[max(env(safe-area-inset-bottom),10px)] sm:pb-5"
          >
            <ul className="grid grid-cols-4">
              {TABS.map(({ id, label, Icon }) => {
                const active = tab === id;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => {
                        setTab(id);
                        if (id === "history") setDetail(null);
                      }}
                      aria-current={active ? "page" : undefined}
                      className="flex min-h-16 w-full flex-col items-center justify-center gap-1"
                    >
                      <span className={cx(
                        "flex h-8 w-16 items-center justify-center rounded-full transition-colors",
                        active ? "bg-brand-100 text-brand-900" : "text-ink-2",
                      )}>
                        <Icon size={24} strokeWidth={active ? 2.5 : 2} aria-hidden="true" />
                      </span>
                      <span className={cx("text-[13px] whitespace-nowrap sm:text-sm", active ? "font-bold text-brand-900" : "font-medium text-ink-2")}>
                        {label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
        <Toast message={toast} onDone={clearToast} />
      </div>
    </div>
  );
}
