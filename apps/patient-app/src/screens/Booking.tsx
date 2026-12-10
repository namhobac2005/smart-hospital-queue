import { useState, type FormEvent } from "react";
import { CalendarCheck, ChevronLeft, Clock3, MapPin, Stethoscope } from "lucide-react";
import type { DoctorOption } from "../api";
import type { Person } from "../data";
import { Button, PageTitle } from "../ui";

export type BookingPayload = {
  doctorId: string;
  department: string;
  slot: string;
  scheduledAt: string;
  room: string;
  symptomsNote: string;
  doctorName: string;
};

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function Booking({
  person,
  doctors,
  onCreateAppointment,
  onGoHome,
}: {
  person: Person;
  doctors: DoctorOption[];
  onCreateAppointment: (payload: BookingPayload) => Promise<void>;
  onGoHome: () => void;
}) {
  const [departmentId, setDepartmentId] = useState(doctors[0]?.dept_id ?? "");
  const [clinicId, setClinicId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [booked, setBooked] = useState<BookingPayload | null>(null);
  const departments = Array.from(new Map(doctors.map((item) => [item.dept_id, item.department_name])).entries());
  const clinics = doctors.filter((item) => item.dept_id === departmentId)
    .filter((item, index, list) => list.findIndex((other) => other.clinic_id === item.clinic_id) === index);
  const clinic = clinics.find((item) => item.clinic_id === clinicId) ?? clinics[0];
  const clinicDoctors = doctors.filter((item) => item.clinic_id === clinic?.clinic_id);
  const doctor = clinicDoctors.find((item) => item.doctor_id === doctorId) ?? clinicDoctors[0];
  const minDate = localDate(new Date(Date.now() + 24 * 60 * 60 * 1000));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!doctor || !date || !time) {
      setError("Vui lòng chọn bác sĩ, ngày và giờ khám.");
      return;
    }
    const scheduledAt = new Date(`${date}T${time}:00`);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
      setError("Thời gian khám phải ở tương lai.");
      return;
    }
    const displayDate = new Intl.DateTimeFormat("vi-VN", {
      weekday: "long",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(scheduledAt);
    const payload: BookingPayload = {
      doctorId,
      department: doctor.department_name,
      slot: `${displayDate} · ${time}`,
      scheduledAt: scheduledAt.toISOString(),
      room: doctor.clinic_name,
      symptomsNote: note.trim(),
      doctorName: doctor.full_name,
    };

    setSaving(true);
    setError("");
    try {
      await onCreateAppointment(payload);
      setBooked(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể đặt lịch");
    } finally {
      setSaving(false);
    }
  };

  if (booked) {
    return (
      <div className="px-5 pt-6 pb-8">
        <div className="rounded-[28px] border-2 border-ok/30 bg-ok-bg/60 p-6 text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-ok text-white">
            <CalendarCheck size={34} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-ink">Đặt lịch khám thành công</h1>
          <p className="mt-2 text-base text-ink-2">
            Lịch hẹn của <strong className="text-ink">{person.name}</strong> đã được lưu.
          </p>
          <dl className="mt-5 divide-y divide-line/70 rounded-2xl bg-white p-4 text-left">
            <div className="py-2">
              <dt className="text-sm text-ink-2">Bác sĩ</dt>
              <dd className="font-bold text-ink">{booked.doctorName}</dd>
            </div>
            <div className="py-2">
              <dt className="text-sm text-ink-2">Khoa</dt>
              <dd className="font-bold text-ink">{booked.department}</dd>
            </div>
            <div className="py-2">
              <dt className="text-sm text-ink-2">Thời gian</dt>
              <dd className="font-bold text-brand-800">{booked.slot}</dd>
            </div>
            <div className="py-2">
              <dt className="text-sm text-ink-2">Địa điểm</dt>
              <dd className="font-bold text-ink">{booked.room}</dd>
            </div>
          </dl>
        </div>
        <Button className="mt-5" onClick={onGoHome}>Về trang chủ</Button>
      </div>
    );
  }

  return (
    <div className="pb-8">
      <PageTitle title="Đặt lịch khám" subtitle="Chọn khoa, phòng khám và thời gian" />
      {doctors.length === 0 ? (
        <div className="mx-5 rounded-3xl border border-line bg-surface p-5 text-center text-ink-2">
          Hiện chưa có bác sĩ đang hoạt động để đặt lịch.
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4 px-5">
          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ink">
              <Stethoscope size={18} /> Khoa
            </span>
            <select
              value={departmentId}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                setClinicId("");
                setDoctorId("");
              }}
              className="min-h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-base text-ink"
              required
            >
              {departments.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ink">
              <MapPin size={18} /> Phòng khám
            </span>
            <select
              value={clinic?.clinic_id ?? ""}
              onChange={(event) => {
                setClinicId(event.target.value);
                setDoctorId("");
              }}
              className="min-h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-base text-ink"
              required
            >
              {clinics.map((item) => (
                <option key={item.clinic_id} value={item.clinic_id}>
                  {item.clinic_name}
                </option>
              ))}
            </select>
            {clinic?.location && <span className="mt-2 block text-sm text-ink-2">{clinic.location}</span>}
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink">Bác sĩ</span>
            <select
              value={doctor?.doctor_id ?? ""}
              onChange={(event) => setDoctorId(event.target.value)}
              className="min-h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-base text-ink"
              required
            >
              {clinicDoctors.map((item) => (
                <option key={item.doctor_id} value={item.doctor_id}>
                  {item.full_name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ink">
              <CalendarCheck size={18} /> Ngày khám
            </span>
            <input
              type="date"
              min={minDate}
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="min-h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-base text-ink"
              required
            />
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ink">
              <Clock3 size={18} /> Giờ khám
            </span>
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="min-h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-base text-ink"
              required
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-ink">Triệu chứng / ghi chú</span>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              rows={4}
              className="w-full rounded-2xl border-2 border-line bg-white p-4 text-base text-ink"
              placeholder="Thông tin thêm để bác sĩ chuẩn bị"
            />
          </label>

          {error && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-sm text-bad">{error}</p>}
          <Button type="submit" disabled={saving}>
            {saving ? "Đang lưu lịch hẹn…" : "Xác nhận đặt lịch"}
          </Button>
          <Button type="button" variant="secondary" onClick={onGoHome}>
            <ChevronLeft size={20} /> Quay lại
          </Button>
        </form>
      )}
    </div>
  );
}
