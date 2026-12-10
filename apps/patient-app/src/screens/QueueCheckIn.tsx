import { useState } from "react";
import { MapPin, TicketPlus } from "lucide-react";
import type { CheckInClinic } from "../api";
import { BottomSheet, Button } from "../ui";

export default function QueueCheckIn({
  open,
  clinics,
  patientName,
  onClose,
  onCheckIn,
}: {
  open: boolean;
  clinics: CheckInClinic[];
  patientName: string;
  onClose: () => void;
  onCheckIn: (clinicId: string, serviceTypeId: string) => Promise<void>;
}) {
  const [clinicId, setClinicId] = useState("");
  const [serviceTypeId, setServiceTypeId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const clinic = clinics.find((item) => item.clinic_id === clinicId) ?? clinics[0];
  const serviceId = clinic?.services.some((item) => item.service_type_id === serviceTypeId)
    ? serviceTypeId
    : clinic?.services[0]?.service_type_id ?? "";

  const submit = async () => {
    if (!clinic || !serviceId) return;
    setSaving(true);
    setError("");
    try {
      await onCheckIn(clinic.clinic_id, serviceId);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể lấy số khám");
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Lấy số khám"
      description={`Tạo lượt khám cho hồ sơ ${patientName}`}
      footer={
        <Button onClick={submit} disabled={saving || !clinic || !serviceId}>
          <TicketPlus size={22} aria-hidden="true" />
          {saving ? "Đang lấy số…" : "Xác nhận lấy số"}
        </Button>
      }
    >
      {clinics.length === 0 ? (
        <p className="rounded-2xl bg-surface p-4 text-base text-ink-2">
          Hiện chưa có phòng khám và dịch vụ nào nhận lượt mới.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-base font-semibold text-ink">
              <MapPin size={18} aria-hidden="true" /> Phòng khám
            </span>
            <select
              value={clinic?.clinic_id ?? ""}
              onChange={(event) => {
                setClinicId(event.target.value);
                setServiceTypeId("");
              }}
              className="min-h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-base text-ink"
            >
              {clinics.map((item) => (
                <option key={item.clinic_id} value={item.clinic_id}>
                  {item.clinic_name} · {item.department_name}
                </option>
              ))}
            </select>
            {clinic?.location && <span className="mt-1.5 block text-sm text-ink-2">{clinic.location}</span>}
          </label>

          <label className="block">
            <span className="mb-1.5 block text-base font-semibold text-ink">Dịch vụ</span>
            <select
              value={serviceId}
              onChange={(event) => setServiceTypeId(event.target.value)}
              className="min-h-14 w-full rounded-2xl border-2 border-line bg-white px-4 text-base text-ink"
            >
              {clinic?.services.map((service) => (
                <option key={service.service_type_id} value={service.service_type_id}>
                  {service.service_name}
                </option>
              ))}
            </select>
          </label>
          {error && <p role="alert" className="rounded-xl bg-bad-bg px-4 py-3 text-sm text-bad">{error}</p>}
        </div>
      )}
    </BottomSheet>
  );
}
