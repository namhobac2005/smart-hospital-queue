import { useCallback, useEffect, useState } from 'react'
import { ClipboardCheck, Users } from 'lucide-react'
import { roomStats, type Patient, type Room, type User } from '../data'
import ClinicDirectory from '../components/ClinicDirectory'
import ClinicInspector from '../components/ClinicInspector'
import { getTransferClinics, type PriorityReason, type TransferClinic } from '../api'

type Props = {
  rooms: Room[]
  users: User[]
  onPrioritize: (roomId: string, patientId: string, reason: PriorityReason) => void
  onTransfer: (patients: Patient[], clinicId: string, serviceTypeId: string) => Promise<void>
  onUpdateRoom: (roomId: string, fn: (r: Room) => Room) => void
  notify: (msg: string) => void
}

export default function OpsDashboard({ rooms, users, onPrioritize, onTransfer, onUpdateRoom, notify }: Props) {
  const [selectedId, setSelectedId] = useState(rooms[0].id)
  const room = rooms.find((r) => r.id === selectedId) ?? rooms[0]
  const [moveRequest, setMoveRequest] = useState<{ patients: Patient[]; sourceId: string } | null>(null)
  const [transferClinics, setTransferClinics] = useState<TransferClinic[]>([])
  const [targetClinicId, setTargetClinicId] = useState('')
  const [targetServiceId, setTargetServiceId] = useState('')
  const [moving, setMoving] = useState(false)
  const [moveError, setMoveError] = useState('')

  useEffect(() => {
    if (!moveRequest) return
    getTransferClinics()
      .then(setTransferClinics)
      .catch((error: unknown) => setMoveError(error instanceof Error ? error.message : 'Không tải được phòng khám đích'))
  }, [moveRequest])

  const destinations = transferClinics.filter((clinic) => clinic.clinic_id !== moveRequest?.sourceId)
  const targetClinic = destinations.find((clinic) => clinic.clinic_id === targetClinicId) ?? destinations[0]
  const targetService = targetClinic?.services.find((service) => service.service_type_id === targetServiceId)
    ?? targetClinic?.services[0]

  useEffect(() => {
    if (!targetClinic) return
    if (targetClinicId !== targetClinic.clinic_id) setTargetClinicId(targetClinic.clinic_id)
    if (!targetClinic.services.some((service) => service.service_type_id === targetServiceId))
      setTargetServiceId(targetClinic.services[0]?.service_type_id ?? '')
  }, [targetClinic, targetClinicId, targetServiceId])

  const submitTransfer = async () => {
    if (!moveRequest || !targetClinic || !targetService) return
    setMoving(true)
    setMoveError('')
    try {
      await onTransfer(moveRequest.patients, targetClinic.clinic_id, targetService.service_type_id)
      setMoveRequest(null)
    } catch (error) {
      setMoveError(error instanceof Error ? error.message : 'Không thể chuyển bệnh nhân')
    } finally {
      setMoving(false)
    }
  }

  const nursesOf = useCallback(
    (roomId: string) => users.filter((u) => u.role === 'nurse' && u.room === roomId && u.status === 'active'),
    [users],
  )

  const stats = rooms.map((r) => ({ r, s: roomStats(r) }))
  const totalWaiting = stats.reduce((n, x) => n + x.s.waiting, 0)
  const received = stats.reduce((n, x) => n + x.s.received, 0)

  const chip = 'inline-flex h-10 items-center gap-2 rounded-lg px-3 text-[13px] whitespace-nowrap ring-1 ring-inset'

  return (
    <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
      <header className="shrink-0 border-b border-line bg-white">
        <div className="flex min-h-[72px] flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
          <div className="mr-auto">
            <div className="text-[12.5px] text-muted">Điều hành / Khoa Nội</div>
            <h1 className="text-[20px] leading-tight font-bold tracking-tight text-ink">Bảng điều hành đa phòng</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span title="Tải chờ toàn khoa" className={`${chip} bg-brand-soft text-brand ring-brand/15`}>
              <Users size={16} /> Tổng đang chờ:
              <b className="tabular text-[14px]">{totalWaiting}</b>
            </span>
            <span title="Tổng số lượt đã tiếp nhận hôm nay" className={`${chip} bg-teal-50 text-teal-800 ring-teal-200`}>
              <ClipboardCheck size={16} /> Đã tiếp nhận hôm nay:
              <b className="tabular text-[14px]">{received}</b>
            </span>
            <span className={`${chip} bg-slate-50 text-slate-600 ring-line`}>
              Chưa cấu hình ngưỡng cảnh báo
            </span>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 gap-4 p-4 overflow-hidden">
        <div className="flex flex-col min-w-[300px] w-[45%] max-w-[70%] resize-x overflow-hidden pr-2">
          <ClinicDirectory rooms={rooms} nursesOf={nursesOf} selectedId={room.id} onSelect={setSelectedId} />
        </div>
        
        <div className="flex-1 min-w-0 overflow-y-auto">
          <ClinicInspector
            key={room.id}
            room={room}
            nurses={nursesOf(room.id)}
            onPrioritize={(p, reason) => onPrioritize(room.id, p.id, reason)}
            onMove={(patients) => {
              setMoveError('')
              setMoveRequest({ patients, sourceId: room.id })
              setTargetClinicId('')
              setTargetServiceId('')
            }}
            onTogglePause={() => {
              onUpdateRoom(room.id, (r) => ({ ...r, paused: !r.paused }))
              notify(room.paused ? `Đã tiếp tục nhận bệnh nhân tại ${room.short}` : `Đã tạm ngưng nhận bệnh nhân tại ${room.short}`)
            }}
          />
        </div>
      </div>
      {moveRequest && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="transfer-title"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 id="transfer-title" className="text-lg font-bold text-ink">
              Chuyển {moveRequest.patients.length === 1 ? 'bệnh nhân' : `${moveRequest.patients.length} bệnh nhân`}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Lượt khám sẽ được xếp số mới theo hàng đợi của phòng đích.
            </p>
            <label className="mt-5 block text-sm font-semibold text-ink">
              Phòng khám đích
              <select
                value={targetClinic?.clinic_id ?? ''}
                onChange={(event) => {
                  setTargetClinicId(event.target.value)
                  setTargetServiceId('')
                }}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-line bg-white px-3 font-normal"
              >
                {destinations.map((clinic) => (
                  <option key={clinic.clinic_id} value={clinic.clinic_id}>
                    {clinic.clinic_name} · {clinic.department_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-4 block text-sm font-semibold text-ink">
              Dịch vụ
              <select
                value={targetService?.service_type_id ?? ''}
                onChange={(event) => setTargetServiceId(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-lg border border-line bg-white px-3 font-normal"
              >
                {targetClinic?.services.map((service) => (
                  <option key={service.service_type_id} value={service.service_type_id}>{service.service_name}</option>
                ))}
              </select>
            </label>
            {moveError && <p role="alert" className="mt-3 text-sm text-red-700">{moveError}</p>}
            {!destinations.length && <p className="mt-3 text-sm text-muted">Không có phòng khám khả dụng để chuyển.</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setMoveRequest(null)}
                disabled={moving}
                className="h-10 rounded-lg px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                onClick={() => void submitTransfer()}
                disabled={moving || !targetService}
                className="h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50"
              >
                {moving ? 'Đang chuyển…' : 'Chuyển và lấy số mới'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
