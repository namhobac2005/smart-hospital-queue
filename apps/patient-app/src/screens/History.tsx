import { useMemo, useState } from 'react'
import { CalendarCheck, CalendarDays, ChevronDown, ChevronRight, Hospital, RotateCcw, SearchX, Stethoscope } from 'lucide-react'
import { DOCTORS, type Person, type Visit } from '../data'
import { Avatar, BottomSheet, Button, PageTitle, cx } from '../ui'

type FilterKey = 'time' | 'dept' | 'doctor'

const CURRENT_YEAR = new Date().getFullYear()
const TIME_OPTIONS = [
  { id: 'all', label: 'Tất cả thời gian' },
  { id: '3m', label: '3 tháng gần đây' },
  { id: '6m', label: '6 tháng gần đây' },
  { id: `y${CURRENT_YEAR}`, label: `Năm ${CURRENT_YEAR}` },
  { id: `y${CURRENT_YEAR - 1}`, label: `Năm ${CURRENT_YEAR - 1}` },
]

function matchTime(visit: Visit, filter: string) {
  const date = new Date(visit.iso)
  if (Number.isNaN(date.getTime())) return filter === 'all'
  if (filter.startsWith('y')) return visit.iso.startsWith(filter.slice(1))
  if (filter === 'all') return true
  const months = (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24 * 30.4)
  return months >= 0 && months <= Number.parseInt(filter, 10)
}

export default function History({
  person,
  visits,
  onOpen,
  onBook,
}: {
  person: Person
  visits: Visit[]
  onOpen: (id: string) => void
  onBook: () => void
}) {
  const [time, setTime] = useState('all')
  const [dept, setDept] = useState('all')
  const [doctor, setDoctor] = useState('all')
  const [sheet, setSheet] = useState<FilterKey | null>(null)

  const departments = useMemo(() => Array.from(new Set(visits.map((visit) => visit.department))), [visits])
  const doctorIds = useMemo(() => Array.from(new Set(visits.map((visit) => visit.doctorId))), [visits])
  const doctorName = (id: string) =>
    visits.find((visit) => visit.doctorId === id)?.doctorName ?? DOCTORS[id]?.name ?? 'Bác sĩ'
  const list = visits.filter((visit) =>
    matchTime(visit, time) &&
    (dept === 'all' || visit.department === dept) &&
    (doctor === 'all' || visit.doctorId === doctor),
  )
  const anyFilter = time !== 'all' || dept !== 'all' || doctor !== 'all'

  const chips: { key: FilterKey; label: string; Icon: typeof CalendarDays; value: string | null }[] = [
    {
      key: 'time',
      label: 'Thời gian',
      Icon: CalendarDays,
      value: time === 'all' ? null : TIME_OPTIONS.find((option) => option.id === time)?.label ?? null,
    },
    { key: 'dept', label: 'Khoa khám', Icon: Hospital, value: dept === 'all' ? null : dept },
    { key: 'doctor', label: 'Bác sĩ', Icon: Stethoscope, value: doctor === 'all' ? null : doctorName(doctor) },
  ]

  const sheetOptions: { id: string; label: string }[] =
    sheet === 'time'
      ? TIME_OPTIONS
      : sheet === 'dept'
        ? [{ id: 'all', label: 'Tất cả khoa' }, ...departments.map((name) => ({ id: name, label: name }))]
        : sheet === 'doctor'
          ? [{ id: 'all', label: 'Tất cả bác sĩ' }, ...doctorIds.map((id) => ({ id, label: doctorName(id) }))]
          : []
  const sheetValue = sheet === 'time' ? time : sheet === 'dept' ? dept : doctor
  const setSheetValue = sheet === 'time' ? setTime : sheet === 'dept' ? setDept : setDoctor

  return (
    <div className="pb-8">
      <PageTitle title="Lịch sử khám" subtitle={`Các lần khám đã hoàn tất · ${person.name}`} />

      <div className="sticky top-0 z-20 border-b border-line/60 bg-white/95 px-5 py-3 backdrop-blur">
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5" role="toolbar" aria-label="Bộ lọc">
          {chips.map(({ key, label, Icon, value }) => (
            <button
              key={key}
              type="button"
              onClick={() => setSheet(key)}
              aria-haspopup="dialog"
              className={cx(
                'inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 text-base font-semibold whitespace-nowrap transition',
                value ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-white text-ink hover:border-brand-700',
              )}
            >
              <Icon size={20} aria-hidden="true" />
              <span className="max-w-[9.5rem] truncate">{value ?? label}</span>
              <ChevronDown size={18} strokeWidth={2.6} aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="mt-2 flex min-h-8 items-center justify-between">
          <p className="text-base text-ink-2" aria-live="polite">
            <strong className="font-bold text-ink">{list.length}</strong> lần khám
          </p>
          {anyFilter && (
            <button
              type="button"
              onClick={() => {
                setTime('all')
                setDept('all')
                setDoctor('all')
              }}
              className="inline-flex min-h-12 items-center gap-1.5 px-1 text-base font-semibold text-brand-800"
            >
              <RotateCcw size={18} aria-hidden="true" /> Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      <ul className="flex flex-col gap-4 px-5 pt-4">
        {list.map((visit) => {
          const doc = DOCTORS[visit.doctorId] ?? {
            id: visit.doctorId,
            name: visit.doctorName ?? 'Bác sĩ',
            title: visit.doctorTitle ?? 'Bác sĩ',
          }
          return (
            <li key={visit.id}>
              <article className="overflow-hidden rounded-3xl border border-line/80 bg-white shadow-[0_8px_24px_-16px_rgba(15,30,38,0.35)]">
                <button
                  type="button"
                  onClick={() => onOpen(visit.id)}
                  aria-label={`${visit.diagnosis}, ngày ${visit.date}. Xem chi tiết`}
                  className="block w-full p-4 text-left hover:bg-surface/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular flex items-center gap-2 text-base font-semibold text-ink-2">
                      <CalendarCheck size={20} aria-hidden="true" />
                      {visit.date} - {visit.time}
                    </span>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-base font-semibold text-brand-800">
                      {visit.department}
                    </span>
                  </div>
                  <h2 className="mt-3 text-[22px] leading-snug font-bold text-ink">{visit.diagnosis}</h2>
                  <div className="mt-3 flex items-center gap-3">
                    <Avatar name={doc.name} photo={doc.photo} size={44} />
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-ink">{doc.name}</p>
                      <p className="text-base text-ink-2">{doc.title}</p>
                    </div>
                  </div>
                  <span className="mt-3 inline-flex min-h-12 items-center gap-1 rounded-xl px-2 text-base font-semibold text-brand-800">
                    Xem chi tiết <ChevronRight size={20} strokeWidth={2.6} aria-hidden="true" />
                  </span>
                </button>
              </article>
            </li>
          )
        })}
        {list.length === 0 && (
          <li className="rounded-3xl bg-surface px-6 py-10 text-center">
            <SearchX size={36} className="mx-auto text-ink-2" aria-hidden="true" />
            <p className="mt-3 text-lg font-bold">
              {visits.length ? 'Không tìm thấy lần khám phù hợp' : 'Chưa có lịch sử khám'}
            </p>
            <p className="mt-1 text-base text-ink-2">
              {visits.length
                ? 'Hãy thử chọn khoảng thời gian khác hoặc xóa bộ lọc.'
                : 'Các lần khám đã hoàn tất sẽ xuất hiện tại đây sau khi bệnh viện cập nhật hồ sơ.'}
            </p>
          </li>
        )}
      </ul>

      {visits.length > 0 && (
        <div className="px-5 pt-4">
          <Button variant="secondary" onClick={onBook}>Đặt lịch khám mới</Button>
        </div>
      )}

      <BottomSheet
        open={!!sheet}
        onClose={() => setSheet(null)}
        title={sheet === 'time' ? 'Lọc theo thời gian' : sheet === 'dept' ? 'Lọc theo khoa khám' : 'Lọc theo bác sĩ'}
      >
        <ul className="flex flex-col gap-2" role="radiogroup">
          {sheetOptions.map((option) => {
            const selected = option.id === sheetValue
            const doc = sheet === 'doctor' && option.id !== 'all'
              ? DOCTORS[option.id] ?? { id: option.id, name: doctorName(option.id), title: 'Bác sĩ' }
              : null
            return (
              <li key={option.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setSheetValue(option.id)
                    setSheet(null)
                  }}
                  className={cx(
                    'flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left text-lg font-semibold',
                    selected ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-transparent bg-surface text-ink',
                  )}
                >
                  {doc && <Avatar name={doc.name} photo={doc.photo} size={40} />}
                  <span className="flex-1">{option.label}</span>
                  {selected && <span aria-hidden="true" className="size-3 rounded-full bg-brand-700" />}
                </button>
              </li>
            )
          })}
        </ul>
      </BottomSheet>
    </div>
  )
}
