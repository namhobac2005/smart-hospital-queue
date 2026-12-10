import { DoorOpen, Megaphone, Pause, Play, Stethoscope } from 'lucide-react'
import { roomStats, type Patient, type Room, type User } from '../data'
import type { PriorityReason } from '../api'
import InspectorQueue from './InspectorQueue'
import { btn } from './ui'

type Props = {
  room: Room
  nurses: User[]
  initialSelection?: string[]
  onPrioritize: (p: Patient, reason: PriorityReason) => void
  onMove: (ps: Patient[]) => void
  onTogglePause: () => void
}

export default function ClinicInspector({ room, nurses, initialSelection, onPrioritize, onMove, onTogglePause }: Props) {
  const s = roomStats(room)
  const serving = room.patients.find((p) => p.status === 'inroom')
  const called = room.patients.find((p) => p.status === 'called')

  const badge = room.closed
    ? { label: 'Đã đóng hàng đợi', cls: 'bg-red-50 text-red-700', dot: 'bg-red-500' }
    : room.paused
      ? { label: 'Tạm ngưng nhận', cls: 'bg-orange-50 text-orange-800', dot: 'bg-orange-500' }
      : { label: 'Đang tiếp nhận', cls: 'bg-emerald-50 text-emerald-700', dot: 'pulse-dot bg-emerald-500' }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-line bg-white p-4">
        <div className="text-[11px] font-bold tracking-wider text-muted uppercase">Chi tiết phòng đang chọn</div>
        <div className="mt-1.5 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[18px] leading-tight font-bold text-ink">
                PHÒNG {room.id} · {room.title}
              </h2>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${badge.cls}`}>
                <span className={`size-1.5 rounded-full ${badge.dot}`} /> {badge.label}
              </span>
            </div>
            <div className="mt-1 text-[13px] text-muted">
              {room.doctor} · Điều dưỡng:{' '}
              {nurses.length ? (
                <span className="font-medium text-slate-700">{nurses.map((n) => n.fullName).join(', ')}</span>
              ) : (
                <span className="font-medium text-red-600">Chưa có người trực</span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button onClick={onTogglePause} disabled={room.closed} className={`${btn.base} ${btn.secondary} h-9 px-3 text-[13px] disabled:opacity-50`}>
              {room.paused ? <Play size={15} /> : <Pause size={15} />}
              {room.paused ? 'Tiếp tục nhận' : 'Tạm ngưng nhận'}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-inset ring-line">
            <div className="text-[12px] font-semibold text-slate-700">Bệnh nhân đang chờ</div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="tabular text-[28px] leading-none font-bold text-ink">{s.waiting}</span>
              <span className="text-[12px] text-muted">Chưa có định mức</span>
            </div>
          </div>
          <div className="rounded-xl bg-teal-50 p-3.5 ring-1 ring-inset ring-teal-200">
            <div className="text-[12px] font-semibold text-slate-700">Đã tiếp nhận hôm nay</div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="tabular text-[28px] leading-none font-bold text-teal-700">{s.received}</span>
              <span className="text-[12px] text-muted">Định mức chưa cấu hình</span>
            </div>
            <div className="tabular mt-2 text-[12px] font-medium text-slate-600">
              Đã hoàn tất: {s.done} · Đang khám: {s.inroom} · Đã gọi: {s.called}
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] ring-1 ring-line ring-inset">
          <span className="flex items-center gap-1.5">
            <Stethoscope size={14} className="text-emerald-600" />
            <span className="text-muted">Đang khám:</span>
            {serving ? (
              <b className="font-semibold text-ink">
                STT {serving.order} - {serving.name}
                {(serving.priority || serving.urgent) && <span className="font-semibold text-red-600"> (Ưu tiên)</span>}
              </b>
            ) : (
              <span className="text-slate-400">Trống</span>
            )}
          </span>
          <span className="h-3.5 w-px bg-slate-300" />
          <span className="flex items-center gap-1.5">
            <Megaphone size={14} className="text-orange-600" />
            <span className="text-muted">Đã gọi:</span>
            {called ? (
              <b className="font-semibold text-ink">
                STT {called.order} - {called.name}
              </b>
            ) : (
              <span className="text-slate-400">Chưa gọi</span>
            )}
          </span>
          {room.closed && (
            <span className="ml-auto flex items-center gap-1 font-semibold text-red-600">
              <DoorOpen size={14} /> Hàng đợi đã đóng
            </span>
          )}
        </div>
      </section>

      <InspectorQueue patients={room.patients} initialSelection={initialSelection} onPrioritize={onPrioritize} onMove={onMove} />
    </div>
  )
}
