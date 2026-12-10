import { useMemo, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { roomStats, type Room, type Specialty, type User } from '../data'

type Props = {
  rooms: Room[]
  nursesOf: (roomId: string) => User[]
  selectedId: string
  onSelect: (id: string) => void
}

export function RoomState({ room }: { room: Room }) {
  const s = room.closed
    ? { label: 'Đã đóng', dot: 'bg-red-500', text: 'text-red-700' }
    : room.paused
      ? { label: 'Tạm ngưng', dot: 'bg-orange-500', text: 'text-orange-700' }
      : { label: 'Hoạt động', dot: 'bg-emerald-500', text: 'text-emerald-700' }
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold ${s.text}`}>
      <span className={`size-2 rounded-full ${s.dot}`} /> {s.label}
    </span>
  )
}

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

export default function ClinicDirectory({ rooms, nursesOf, selectedId, onSelect }: Props) {
  const [q, setQ] = useState('')
  const [spec, setSpec] = useState<Specialty | 'all'>('all')
  const scoped = useMemo(() => {
    const k = norm(q.trim())
    return rooms
      .filter((r) => spec === 'all' || r.specialty === spec)
      .filter((r) => {
        if (!k) return true
        const hay = [r.id, r.title, r.doctor, ...nursesOf(r.id).map((n) => n.fullName)].join(' ')
        return norm(hay).includes(k)
      })
      .map((r) => ({ r, s: roomStats(r) }))
  }, [rooms, q, spec, nursesOf])

  const list = scoped
  const specCount = (s: Specialty) => rooms.filter((r) => r.specialty === s).length

  return (
    <section aria-label="Danh sách tổng quan phòng khám" className="flex min-h-0 flex-col rounded-2xl border border-line bg-white">
      <div className="space-y-3 border-b border-line p-4">
        <section className="shrink-0 rounded-2xl border border-line bg-white p-4 space-y-3">
        <h2 className="text-[12px] font-bold tracking-wider text-ink uppercase">Bộ lọc & Tìm kiếm</h2>
          <div className="flex items-center justify-between">
            <h2 className="text-[12px] font-bold tracking-wider text-ink uppercase">Danh sách tổng quan phòng khám</h2>
            <span className="tabular text-[12px] text-muted">{list.length} phòng</span>
          </div>
          <div className="flex gap-2">
            <label className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm phòng, bác sĩ..."
                className="h-10 w-full rounded-lg border border-line bg-white pr-3 pl-9 text-[13.5px] outline-none placeholder:text-slate-400 focus:border-brand focus:ring-3 focus:ring-brand/15"
              />
            </label>
            <label className="relative">
              <span className="sr-only">Chuyên khoa</span>
              <select
                value={spec}
                onChange={(e) => setSpec(e.target.value as Specialty | 'all')}
                className="h-10 appearance-none rounded-lg border border-line bg-white pr-9 pl-3 text-[13.5px] font-medium text-slate-700 outline-none focus:border-brand focus:ring-3 focus:ring-brand/15"
              >
                <option value="all">Chuyên khoa: Tất cả ({rooms.length})</option>
                <option value="Tim mạch">Tim mạch ({specCount('Tim mạch')})</option>
                <option value="Tổng quát">Tổng quát ({specCount('Tổng quát')})</option>
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-slate-500" />
            </label>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)] gap-3 border-b border-line bg-slate-50/70 px-4 py-2 text-[11px] font-semibold tracking-wider text-muted uppercase">
        <span>Phòng khám</span>
        <span>Đang chờ</span>
        <span>Đã nhận hôm nay</span>
      </div>

      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
        {list.map(({ r, s }) => {
          const sel = r.id === selectedId
          const nurses = nursesOf(r.id)
          return (
            <li key={r.id}>
              <button
                onClick={() => onSelect(r.id)}
                aria-current={sel}
                className={`grid w-full grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.1fr)] items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  sel ? 'border-brand bg-brand-soft ring-1 ring-brand' : 'border-transparent hover:border-line hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <RoomState room={r} />
                  <div className="mt-0.5 text-[13.5px] leading-snug font-bold text-ink">
                    P.{r.id} · {r.title}
                  </div>
                  <div className="mt-0.5 text-[12px] leading-snug text-muted">
                    {r.doctor} ·{' '}
                    {nurses.length ? (
                      `ĐD. ${nurses.map((n) => n.fullName).join(', ')}`
                    ) : (
                      <span className="font-medium text-red-600">Chưa có ĐD trực</span>
                    )}
                  </div>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="tabular text-[12.5px] font-semibold text-ink">Đang chờ: {s.waiting}</div>
                  <div className="text-[11.5px] text-muted">Chưa có định mức</div>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="tabular text-[12.5px] font-semibold text-ink">Đã nhận: {s.received}</div>
                  <div className="tabular text-[11.5px] text-muted">Đã khám: {s.done}</div>
                </div>
              </button>
            </li>
          )
        })}
        {!list.length && <li className="px-4 py-10 text-center text-[13.5px] text-muted">Không tìm thấy phòng khám phù hợp</li>}
      </ul>
    </section>
  )
}
