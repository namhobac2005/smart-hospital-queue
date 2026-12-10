import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, BellRing, CalendarClock, CalendarPlus, CalendarX2, Check, ChevronDown, ChevronRight, CircleCheck, Clock3, History, Inbox, MapPin, PauseCircle, TicketPlus, Users, X, } from 'lucide-react'
import { DOCTORS, MINUTES_PER_PERSON, SLOTS, THEMES, queueStatus, themeVars, ticketLabel,
  type Appointment, type Person, type Queue, } from '../data'
import type { CheckInClinic } from '../api'
import { Avatar, BottomSheet, Button, ConfirmDialog, StatusPill, cx } from '../ui'
import QueueCheckIn from './QueueCheckIn'


// THÊM dữ liệu cấu trúc Ngày -> Ca khám -> Khung giờ 1 tiếng (đặt phía trên component Home)
const AVAILABLE_SCHEDULE = [
  {
    id: '2026-10-26',
    dow: 'Thứ Hai',
    date: '26/10',
    daysAway: 1,
    sessions: [
      { id: 'morning', label: 'Ca Sáng', sub: '07:00 - 11:30', slots: ['07:00 - 08:00', '08:00 - 09:00', '09:00 - 10:00'] },
      { id: 'afternoon', label: 'Ca Chiều', sub: '13:00 - 16:30', slots: ['13:00 - 14:00', '15:00 - 16:00'] },
    ],
  },
  {
    id: '2026-10-27',
    dow: 'Thứ Ba',
    date: '27/10',
    daysAway: 2,
    sessions: [
      { id: 'morning', label: 'Ca Sáng', sub: '07:00 - 11:30', slots: ['08:00 - 09:00', '10:00 - 11:00'] },
      { id: 'afternoon', label: 'Ca Chiều', sub: '13:00 - 16:30', slots: ['13:00 - 14:00', '14:00 - 15:00', '15:00 - 16:00'] },
    ],
  },
  {
    id: '2026-10-29',
    dow: 'Thứ Năm',
    date: '29/10',
    daysAway: 4,
    sessions: [
      { id: 'morning', label: 'Ca Sáng', sub: '07:00 - 11:30', slots: ['07:00 - 08:00', '09:00 - 10:00', '10:00 - 11:00'] },
    ],
  },
]

function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Chào buổi sáng'
  if (h < 14) return 'Chào buổi trưa'
  if (h < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

function QueueCard({
  q,
  total,
  onOpenAll,
  onCancel,
  onFlowStepClick,
}: {
  q: Queue
  total: number
  onOpenAll: () => void
  onCancel: () => void
  onFlowStepClick: (stepId: string) => void
}) {
  const status = queueStatus(q)
  const called = status === 'called' || status === 'in_service'
  const inService = status === 'in_service'
  const completed = status === 'completed'
  const paused = status === 'paused'
  const ewt = q.ahead * MINUTES_PER_PERSON
  const sub = called ? 'text-on-dark-2' : 'text-(--t-ink)'
  const priorityLabels = {
    ELDERLY: 'Người cao tuổi',
    PREGNANT: 'Phụ nữ mang thai',
    CHILD: 'Trẻ nhỏ',
    STAFF: 'Ưu tiên khác',
  } as const
  // const sub = 'text-white/90'
  
  return (
    <article
      aria-label={`Hàng đợi ${q.service}, số ${ticketLabel(q.prefix, q.ticketNo)}`}
      className={cx(
        'relative overflow-hidden rounded-[28px] border-2 p-5 shadow-[0_20px_40px_-22px_rgba(15,30,38,0.55)] transition-colors duration-500',
        called
          ? 'border-ok-deep bg-ok-deep text-white'
          : 'border-(--t-200) bg-[linear-gradient(165deg,var(--t-100)_0%,var(--t-50)_100%)] text-(--t-ink)',
      )}
    >
      <div
        aria-hidden="true"
        className={cx(
          'pointer-events-none absolute -top-24 -right-20 size-64 rounded-full',
          called ? 'bg-white/[0.06]' : 'bg-white/45',
        )}
      />
      <div className="relative flex items-center justify-between gap-2">
        <StatusPill status={status} />
        <button
          type="button"
          onClick={onOpenAll}
          aria-haspopup="dialog"
          className="inline-flex min-h-12 items-center gap-1 rounded-full bg-white px-3.5 text-base font-semibold text-ink shadow-sm ring-1 ring-black/5 hover:bg-surface"
        >
          Đang chờ: {total} hàng đợi
          <ChevronDown size={20} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>

      <div className="relative mt-6 text-center">
        <p className={cx('text-base font-medium', sub)}>Số thứ tự của bạn</p>
        <p className="tabular mt-1 text-[40px] leading-none font-extrabold tracking-[0.04em]">
          {ticketLabel(q.prefix, q.ticketNo)}
        </p>

        <div
          aria-live="polite"
          className={cx(
            'mx-auto mt-5 inline-flex min-h-11 items-center gap-2.5 rounded-full bg-white px-4 py-2 text-lg font-semibold',
            called ? 'text-ok-ink' : 'animate-live-ring text-ink',
          )}
        >
          <span className="relative flex size-3 shrink-0" aria-hidden="true">
            {!paused && <span className="absolute inset-0 animate-ring rounded-full bg-ok" />}
            <span className={cx('relative size-3 rounded-full', paused ? 'bg-warn' : 'bg-ok')} />
          </span>
          {completed ? (
            <span>Bước này đã hoàn tất</span>
          ) : inService ? (
            <span>Bạn đang được khám tại {q.room}</span>
          ) : called ? (
            <span>Mời bạn vào {q.room} ngay</span>
          ) : paused ? (
            <span>Phòng tạm dừng gọi số</span>
          ) : (
            <span>
              Đang gọi số {ticketLabel(q.prefix, q.currentNo)}{' '}
              <span className="whitespace-nowrap">(Còn {q.ahead} người nữa)</span>
            </span>
          )}
        </div>
      </div>

      <dl
        className={cx(
          'relative mt-6 divide-y rounded-2xl px-4',
          called ? 'divide-white/15 bg-white/[0.07]' : 'divide-(--t-200) bg-white/60',
        )}
      >
        <div className="flex items-center gap-3.5 py-3.5">
          <Clock3 size={26} className={cx('shrink-0', sub)} aria-hidden="true" />
          <div className="min-w-0">
            <dt className={cx('text-base', sub)}>Thời gian chờ dự kiến</dt>
            <dd className="text-xl font-bold">{completed ? 'Đã hoàn tất' : called ? 'Đến lượt bạn' : paused ? 'Đang cập nhật…' : `~ ${ewt} phút nữa`}</dd>
          </div>
        </div>
        <div className="flex items-center gap-3.5 py-3.5">
          <MapPin size={26} className={cx('shrink-0', sub)} aria-hidden="true" />
          <div className="min-w-0">
            <dt className={cx('text-base', sub)}>{q.service}</dt>
            <dd className="text-xl font-bold">
              {q.room} · {q.floor}
            </dd>
          </div>
        </div>
        {q.priorityReason && (
          <div className="flex items-center gap-3.5 py-3.5">
            <Users size={26} className={cx('shrink-0', sub)} aria-hidden="true" />
            <div className="min-w-0">
              <dt className={cx('text-base', sub)}>Lý do ưu tiên</dt>
              <dd className="text-xl font-bold">{priorityLabels[q.priorityReason]}</dd>
            </div>
          </div>
        )}
      </dl>

      {q.flow && q.flow.length > 0 && (
        <section aria-label="Các bước khám" className="relative mt-5 rounded-2xl bg-white/75 px-4 py-4">
          <h3 className="mb-3 text-base font-bold">Các bước khám</h3>
          <ol className="space-y-3">
            {q.flow.map((step, index) => {
              const statusLabel = {
                WAITING: 'Đang chờ',
                CALLED: 'Đã gọi',
                IN_PROGRESS: 'Đang thực hiện',
                COMPLETED: 'Hoàn tất',
                SKIPPED: 'Qua lượt',
                CANCELLED: 'Đã hủy',
              }[step.status]
              const completed = step.status === 'COMPLETED'
              const active = step.status === 'IN_PROGRESS' || step.status === 'CALLED'
              const time = step.resultAt || step.completedAt || step.startedAt || step.orderedAt
              return (
                <li key={step.id} className="relative flex gap-3">
                  <span className="relative flex w-7 shrink-0 justify-center">
                    {index < q.flow!.length - 1 && <span className="absolute top-7 bottom-[-14px] w-0.5 bg-(--t-200)" />}
                    <button
                      type="button"
                      disabled={step.ticketNo == null}
                      onClick={() => onFlowStepClick(step.id)}
                      className="relative z-10 grid size-7 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--t-solid) disabled:cursor-default"
                      aria-label={step.ticketNo != null ? `Hiển thị số ${String(step.ticketNo).padStart(3, '0')} tại ${step.label}` : undefined}
                    >
                    <span
                      className={cx(
                        'relative z-10 grid size-7 place-items-center rounded-full text-sm font-bold',
                        completed ? 'bg-ok text-white' : active ? 'bg-(--t-solid) text-white' : 'bg-(--t-100) text-(--t-ink)',
                      )}
                    >
                      {index + 1}
                    </span>
                    </button>
                  </span>
                  <button
                    type="button"
                    disabled={step.ticketNo == null}
                    onClick={() => onFlowStepClick(step.id)}
                    className={cx(
                      'min-w-0 flex-1 pb-1 text-left',
                      step.ticketNo != null ? 'rounded-lg hover:bg-(--t-50) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--t-solid)' : 'cursor-default',
                    )}
                    aria-label={step.ticketNo != null ? `Hiển thị số ${String(step.ticketNo).padStart(3, '0')} tại ${step.label}` : undefined}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="font-semibold">{step.label}</span>
                      <span className={cx('shrink-0 text-sm font-semibold', completed ? 'text-ok-ink' : active ? 'text-brand-800' : 'text-ink-2')}>
                        {statusLabel}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-sm text-ink-2">
                      {step.room && <>{step.room}{step.location ? ` · ${step.location}` : ''} · </>}
                      {step.ticketNo != null && <>Số {String(step.ticketNo).padStart(3, '0')} · </>}
                      {step.type === 'CLINICAL' ? 'Khám tại phòng' : 'Cận lâm sàng'}
                      {step.status === 'COMPLETED' && time && (
                        <> · {new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(time))}</>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      <div className="relative mt-4 flex flex-col gap-2.5">
        {completed ? (
          <p className="rounded-xl bg-ok-bg px-4 py-3 text-center text-base font-semibold text-ok-ink">
            Bước này đã hoàn tất
          </p>
        ) : inService ? (
          <p className="rounded-xl bg-ok-bg px-4 py-3 text-center text-base font-semibold text-ok-ink">
            Đã vào phòng khám · Không thể hủy lượt
          </p>
        ) : q.canCancel === false ? (
          <p className="rounded-xl bg-surface px-4 py-3 text-center text-base font-semibold text-ink-2">
            Đây là chỉ định của bác sĩ · Không thể hủy trên ứng dụng
          </p>
        ) : (
          <button
            type="button"
            onClick={onCancel}
            className={cx(
              'flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 text-base font-semibold transition active:scale-[0.98]',
              called
                ? 'border-white bg-white text-bad hover:bg-bad-bg'
                : 'border-bad bg-bad text-white hover:bg-[#7f1616]'
            )}
          >
            <X size={20} strokeWidth={2.6} aria-hidden="true" /> Hủy lượt khám
          </button>
        )}
      </div>
    </article>
  )
}

function AppointmentCard({
  a,
  onCancel,
}: {
  a: Appointment
  onCancel: () => void
}) {
  const doc = DOCTORS[a.doctorId] ?? {
    id: a.doctorId,
    name: a.doctorName ?? 'Bác sĩ',
    title: a.doctorTitle ?? '',
  }
  const [day, time] = a.slot.split(' · ')
  const cancelled = a.status === 'cancelled'
  return (
    <article
      className={cx(
        'overflow-hidden rounded-3xl border bg-white',
        cancelled ? 'border-line/80 bg-surface' : 'border-(--t-200) shadow-[0_8px_24px_-16px_rgba(15,30,38,0.35)]',
      )}
    >
      <div className={cx('flex items-center justify-between gap-3 px-4 py-3', cancelled ? 'bg-surface' : 'bg-(--t-50)')}>
        <div className={cx('flex items-center gap-2.5', cancelled ? 'text-ink-2' : 'text-(--t-ink)')}>
          <CalendarClock size={24} aria-hidden="true" />
          <div className={cx('leading-tight', cancelled && 'line-through')}>
            <p className="text-base font-semibold whitespace-nowrap">{day}</p>
            <p className="tabular text-[22px] font-extrabold whitespace-nowrap">{time}</p>
          </div>
        </div>
        {cancelled ? (
          <StatusPill status="cancelled" />
        ) : (
          <span className="whitespace-nowrap inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-current/40 bg-ok-bg px-3 text-base font-semibold text-ok-ink">
            <CircleCheck size={18} strokeWidth={2.4} aria-hidden="true" /> Đã xác nhận
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 px-4 pt-3">
        <Avatar name={doc.name} photo={doc.photo} size={44} />
        <div className="min-w-0">
          <p className="text-lg font-bold text-ink">{doc.name}</p>
          <p className="text-base text-ink-2">
            {a.department} · {a.room}
          </p>
        </div>
      </div>
      {cancelled ? (
        <p className="px-4 pt-2 pb-4 text-base text-ink-2">Lịch hẹn này đã được hủy.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 p-4">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-bad/50 bg-white text-base font-semibold text-bad hover:bg-bad-bg active:scale-[0.98]"
          >
            <CalendarX2 size={20} aria-hidden="true" /> Hủy lịch
          </button>
        </div>
      )}
    </article>
  )
}

type Confirm =
  | { kind: 'postpone'; queueId: string }
  | { kind: 'cancelQueue'; queueId: string }
  | { kind: 'cancelAppt'; apptId: string }
  | { kind: 'resched'; apptId: string; slot: string }

export default function Home({
  account,
  person,
  people,
  queues,
  appointments,
  checkInClinics,
  onCheckIn,
  onSwitchPerson,
  onCancelQueue,
  onCancelAppt,
  onToast,
  onOpenBooking,
}: {
  account: Person
  person: Person
  people: Person[]
  queues: Queue[]
  appointments: Appointment[]
  checkInClinics: CheckInClinic[]
  onCheckIn: (clinicId: string, serviceTypeId: string) => Promise<void>
  onSwitchPerson: (id: string) => void
  onCancelQueue: (queueId: string) => void
  onCancelAppt: (apptId: string) => void
  onToast: (m: string) => void
  onOpenBooking: () => void
}) {
  const [active, setActive] = useState(0)
  const [sheet, setSheet] = useState<null | 'queues' | 'people' | 'resched'>(null)
  const [checkInOpen, setCheckInOpen] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [confirmSwitch, setConfirmSwitch] = useState<Person | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const [reschedId, setReschedId] = useState<string | null>(null)
  const [reschedStep, setReschedStep] = useState<1 | 2 | 3>(1)
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [newSlot, setNewSlot] = useState<string | null>(null)

  const selectedDayObj = AVAILABLE_SCHEDULE.find((d) => d.id === selectedDayId)
  const selectedSessionObj = selectedDayObj?.sessions.find((s) => s.id === selectedSessionId)
  const queueCards = useRef(new Map<string, HTMLDivElement>())
  useEffect(() => {
    setActive(0)
    track.current?.scrollTo({ left: 0 })
  }, [person.id])

  // Keep the active slide valid when a queue is cancelled.
  useEffect(() => {
    if (active > queues.length - 1) setActive(Math.max(0, queues.length - 1))
  }, [queues.length, active])

  const goTo = (i: number) => {
    const el = track.current
    if (!el) return
    const card = queueCards.current.get(queues[i]?.id)
    el.scrollTo({ left: card?.offsetLeft ?? i * el.clientWidth, behavior: 'smooth' })
    setActive(i)
  }

  const goToQueue = (queueId: string) => {
    const index = queues.findIndex((queue) => queue.id === queueId)
    if (index < 0) {
      onToast('Không tìm thấy thẻ hàng đợi của bước này')
      return
    }
    goTo(index)
    track.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const reschedAppt = appointments.find((a) => a.id === reschedId)
  const confirmQueue = confirm && 'queueId' in confirm ? queues.find((q) => q.id === confirm.queueId) : undefined
  const confirmAppt = confirm && 'apptId' in confirm ? appointments.find((a) => a.id === confirm.apptId) : undefined

  const runConfirm = () => {
    if (!confirm) return
    if (confirm.kind === 'cancelQueue') onCancelQueue(confirm.queueId)
    if (confirm.kind === 'cancelAppt') onCancelAppt(confirm.apptId)
    setConfirm(null)
  }

  // const upcoming = appointments.filter((a) => a.status === 'upcoming').length
  const upcoming = appointments.filter((a) => a.status === 'upcoming')

  return (
    <div className="pb-6">
      <header className="bg-[linear-gradient(180deg,var(--t-50)_0%,#ffffff_100%)] px-5 pt-5 pb-1">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base text-ink-2">{greeting()},</p>
            <h1 className="truncate text-[28px] leading-tight font-bold text-ink">{account.shortName}</h1>
          </div>
          <button
            type="button"
            aria-label="Thông báo, 1 thông báo mới"
            onClick={() => onToast('Bạn sẽ được báo khi còn 2 người phía trước')}
            className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-ink ring-1 ring-line hover:bg-surface"
          >
            <BellRing size={24} aria-hidden="true" />
            <span className="absolute top-2.5 right-2.5 size-2.5 rounded-full bg-bad ring-2 ring-white" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSheet('people')}
          aria-haspopup="dialog"
          className="mt-4 flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 border-(--t-200) bg-(--t-100) px-3.5 py-2.5 text-left hover:border-(--t-ink)"
        >
          <Avatar name={person.name} theme={THEMES[person.theme]} size={44} className="ring-2 ring-white" />
          <span className="min-w-0 flex-1">
            <span className="block text-base text-(--t-ink)">Đang xem hồ sơ của:</span>
            <span className="block truncate text-lg font-bold text-(--t-ink)">{person.name}</span>
          </span>
          <ChevronDown size={26} strokeWidth={2.4} className="shrink-0 text-(--t-ink)" aria-hidden="true" />
        </button>
      </header>

      <section aria-label="Hàng đợi" className="mt-5">
        {queues.length === 0 ? (
          <div className="mx-5 rounded-[28px] border-2 border-dashed border-(--t-200) bg-(--t-50) px-6 py-9 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-white text-(--t-ink)">
              <Inbox size={32} aria-hidden="true" />
            </span>
            <h2 className="mt-4">Chưa có hàng đợi nào</h2>
            <p className="mt-2 text-base text-ink-2">
              {person.name} hiện chưa có lượt khám hôm nay. Lấy số trực tiếp hoặc đặt lịch trước.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <Button onClick={() => setCheckInOpen(true)}>
                <TicketPlus size={22} aria-hidden="true" /> Lấy số khám
              </Button>
              <Button variant="secondary" onClick={onOpenBooking}>
                <CalendarPlus size={22} aria-hidden="true" /> Đặt lịch khám
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div
              ref={track}
              onScroll={(e) => {
                const el = e.currentTarget
                const i = Math.round(el.scrollLeft / el.clientWidth)
                if (i !== active) setActive(i)
              }}
              className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
            >
              {queues.map((q, i) => (
                <div
                  key={q.id}
                  ref={(element) => {
                    if (element) queueCards.current.set(q.id, element)
                    else queueCards.current.delete(q.id)
                  }}
                  className="relative w-full shrink-0 snap-center px-5 pb-6"
                  aria-hidden={i !== active || undefined}
                  inert={i !== active || undefined}
                >
                  {queues.length > 1 && (
                    <>
                      <div aria-hidden="true" className="absolute inset-x-11 top-6 bottom-0 rounded-[28px] bg-(--t-200) opacity-60" />
                      <div aria-hidden="true" className="absolute inset-x-8 top-4 bottom-3 rounded-[28px] bg-(--t-200)" />
                    </>
                  )}
                  <QueueCard
                    q={q}
                    total={queues.length}
                    onOpenAll={() => setSheet('queues')}
                    onCancel={() => setConfirm({ kind: 'cancelQueue', queueId: q.id })}
                    onFlowStepClick={goToQueue}
                  />
                </div>
              ))}
            </div>

            {queues.length > 1 && (
              <div className="flex items-center justify-center" role="group" aria-label="Chọn hàng đợi">
                {queues.map((q, i) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={`Hàng đợi ${i + 1} trên ${queues.length}: ${q.service}`}
                    aria-current={i === active || undefined}
                    className="flex h-12 w-10 items-center justify-center"
                  >
                    <span
                      className={cx('h-2.5 rounded-full transition-all', i === active ? 'w-8 bg-(--t-solid)' : 'w-2.5 bg-[#7c8b91]')}
                    />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </section>
      {queues.length > 0 && (
        <div className="mt-2 px-5">
          <Button variant="secondary" onClick={() => setCheckInOpen(true)}>
            <TicketPlus size={22} aria-hidden="true" /> Lấy thêm số
          </Button>
        </div>
      )}

      <section aria-labelledby="appt-title" className="mt-7 px-5">
        <div className="flex items-end justify-between pb-2.5">
          <h2 id="appt-title" className="px-1 text-lg font-bold text-ink">
            Lịch hẹn sắp tới
          </h2>
          <p className="text-base text-ink-2">{upcoming.length} lịch hẹn</p>
        </div>
        {upcoming.length === 0 ? (
          <p className="rounded-3xl bg-surface px-5 py-6 text-center text-base text-ink-2">
            Chưa có lịch hẹn nào. Bạn có thể đặt lại bác sĩ từ tab Lịch sử.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {upcoming.map((a) => (
              <li key={a.id}>
                <AppointmentCard
                  a={a}
                  onCancel={() => setConfirm({ kind: 'cancelAppt', apptId: a.id })}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* All queues */}
      {/* Reschedule: 3-step wizard (Step 1: Ngày -> Step 2: Ca khám -> Step 3: Khung giờ 1 tiếng) */}
      <BottomSheet
        open={sheet === 'resched' && !!reschedAppt}
        onClose={() => setSheet(null)}
        title={
          reschedStep === 1
            ? 'Chọn ngày khám mới'
            : reschedStep === 2
              ? 'Chọn ca khám'
              : 'Chọn khung giờ khám'
        }
        description={
          reschedStep === 1
            ? `Bước 1/3 • Lịch hiện tại: ${reschedAppt?.slot}`
            : reschedStep === 2
              ? `Bước 2/3 • ${selectedDayObj?.dow}, ${selectedDayObj?.date} (${selectedDayObj?.daysAway} ngày sau)`
              : `Bước 3/3 • ${selectedSessionObj?.label} (${selectedDayObj?.dow}, ${selectedDayObj?.date})`
        }
        footer={
          reschedStep === 1 ? (
            <Button
              disabled={!selectedDayId}
              onClick={() => setReschedStep(2)}
            >
              Tiếp tục chọn ca khám
            </Button>
          ) : reschedStep === 2 ? (
            <div className="flex flex-col gap-3">
              <Button
                disabled={!selectedSessionId}
                onClick={() => setReschedStep(3)}
              >
                Tiếp tục chọn khung giờ
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setReschedStep(1)
                  setSelectedSessionId(null)
                }}
              >
                <ArrowLeft size={20} aria-hidden="true" /> Chọn lại ngày khám
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <Button
                disabled={!newSlot}
                onClick={() => {
                  if (!reschedAppt || !selectedDayObj || !newSlot) return
                  const finalSlot = `${selectedDayObj.dow}, ${selectedDayObj.date} • ${newSlot}`
                  setSheet(null)
                  setConfirm({ kind: 'resched', apptId: reschedAppt.id, slot: finalSlot })
                }}
              >
                Tiếp tục xác nhận
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setReschedStep(2)
                  setNewSlot(null)
                }}
              >
                <ArrowLeft size={20} aria-hidden="true" /> Chọn lại ca khám
              </Button>
            </div>
          )
        }
      >
        {/* Thanh tiến trình 3 bước giống form Thêm người thân */}
        <div className="mb-5 grid grid-cols-3 gap-2" aria-hidden="true">
          <span className="h-2 rounded-full bg-brand-700" />
          <span className={cx('h-2 rounded-full transition-colors', reschedStep >= 2 ? 'bg-brand-700' : 'bg-line')} />
          <span className={cx('h-2 rounded-full transition-colors', reschedStep >= 3 ? 'bg-brand-700' : 'bg-line')} />
        </div>

        {/* BƯỚC 1: CHỌN NGÀY KHÁM */}
        {reschedStep === 1 && (
          <div>
            <p className="mb-3 text-base font-semibold text-ink-2">
              Chỉ hiển thị các ngày sau hôm nay còn lịch trống:
            </p>
            <ul className="flex flex-col gap-2.5" role="radiogroup" aria-label="Ngày khám trống">
              {AVAILABLE_SCHEDULE.map((d) => {
                const selected = selectedDayId === d.id
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setSelectedDayId(d.id)
                        setSelectedSessionId(null)
                        setNewSlot(null)
                      }}
                      className={cx(
                        'flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition',
                        selected ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-line bg-white text-ink hover:border-brand-700',
                      )}
                    >
                      <div>
                        <p className="text-lg font-bold">
                          {d.dow}, {d.date}
                        </p>
                        <p className="text-sm font-medium text-ink-2">
                          Còn {d.sessions.reduce((acc, s) => acc + s.slots.length, 0)} khung giờ trống
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-brand-100 px-3 py-1 text-sm font-bold text-brand-900">
                          {d.daysAway} ngày sau
                        </span>
                        {selected && <Check size={22} strokeWidth={2.8} className="text-brand-800" aria-hidden="true" />}
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {/* BƯỚC 2: CHỌN CA KHÁM LỚN (SÁNG / CHIỀU) */}
        {reschedStep === 2 && selectedDayObj && (
          <div>
            <p className="mb-3 text-base font-semibold text-ink-2">
              Chọn ca khám trong ngày {selectedDayObj.dow} ({selectedDayObj.date}):
            </p>
            <ul className="flex flex-col gap-3" role="radiogroup" aria-label="Ca khám">
              {selectedDayObj.sessions.map((ses) => {
                const selected = selectedSessionId === ses.id
                return (
                  <li key={ses.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setSelectedSessionId(ses.id)
                        setNewSlot(null)
                      }}
                      className={cx(
                        'flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition',
                        selected ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-line bg-white text-ink hover:border-brand-700',
                      )}
                    >
                      <div>
                        <p className="text-lg font-bold">{ses.label}</p>
                        <p className="tabular text-base text-ink-2">
                          Khung giờ: {ses.sub} • Còn {ses.slots.length} ô trống
                        </p>
                      </div>
                      {selected && <Check size={24} strokeWidth={2.8} className="text-brand-800" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {/* BƯỚC 3: CHỌN KHUNG GIỜ NHỎ (1 TIẾNG) */}
        {reschedStep === 3 && selectedSessionObj && (
          <div>
            <p className="mb-3 text-base font-semibold text-ink-2">
              Chọn khung giờ khám (kéo dài 1 tiếng):
            </p>
            <ul className="grid grid-cols-1 gap-2.5" role="radiogroup" aria-label="Khung giờ chi tiết">
              {selectedSessionObj.slots.map((slotTime) => {
                const selected = newSlot === slotTime
                return (
                  <li key={slotTime}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setNewSlot(slotTime)}
                      className={cx(
                        'flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 text-left text-lg font-semibold transition',
                        selected ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-line bg-white text-ink hover:border-brand-700',
                      )}
                    >
                      <Clock3 size={22} aria-hidden="true" />
                      <span className="tabular flex-1">{slotTime}</span>
                      <span className="text-sm font-medium text-ok-ink">Còn trống</span>
                      {selected && <Check size={24} strokeWidth={2.8} aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </BottomSheet>

      {/* Family profile switcher */}
      <BottomSheet
        open={sheet === 'people'}
        onClose={() => setSheet(null)}
        title="Chọn hồ sơ để theo dõi"
        description="Mỗi hồ sơ có một màu riêng để dễ nhận biết"
      >
        <ul className="flex flex-col gap-2.5" role="radiogroup" aria-label="Hồ sơ">
          {people.map((p) => {
            const selected = p.id === person.id
            const t = THEMES[p.theme]
            return (
              <li key={p.id} style={themeVars(t)}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    if (p.id !== person.id) setConfirmSwitch(p)
                    // onSwitchPerson(p.id)
                    setSheet(null)
                  }}
                  className={cx(
                    'flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-3 text-left',
                    selected ? 'border-(--t-solid) bg-(--t-100)' : 'border-(--t-200) bg-(--t-50) hover:border-(--t-solid)',
                  )}
                >
                  <Avatar name={p.name} theme={t} size={48} className="ring-2 ring-white" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold text-(--t-ink)">{p.name}</span>
                    <span className="block text-base text-(--t-ink)">
                      {p.relation} · {p.age ? `${p.age} tuổi` : 'Mới thêm'}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={cx(
                      'flex size-7 shrink-0 items-center justify-center rounded-full border-2',
                      selected ? 'border-(--t-solid) bg-(--t-solid) text-white' : 'border-(--t-ink) bg-white',
                    )}
                  >
                    {selected && <Check size={18} strokeWidth={3} />}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="mt-4 flex items-center gap-2 text-base text-ink-2">
          <Users size={20} aria-hidden="true" /> Quản lý người thân trong tab Hồ sơ.
        </p>
      </BottomSheet>

      {/* Confirmations */}
      <QueueCheckIn
        open={checkInOpen}
        clinics={checkInClinics}
        patientName={person.name}
        onClose={() => setCheckInOpen(false)}
        onCheckIn={onCheckIn}
      />
      {/* switch */}
      <ConfirmDialog
        open={!!confirmSwitch}
        action="chuyển sang hồ sơ của"
        userName={confirmSwitch?.name || ''}
        icon={Users}
        confirmLabel="Chuyển hồ sơ"
        onConfirm={() => {
          if (confirmSwitch) {
            onSwitchPerson(confirmSwitch.id)
            onToast(`Đang xem hồ sơ của ${confirmSwitch.name}`)
          }
          setConfirmSwitch(null)
        }}
        onClose={() => setConfirmSwitch(null)}
      >
        Bạn sẽ theo dõi tiến trình khám và nhận thông báo của{' '}
        <span style={{ color: THEMES['pink'].solid, fontWeight: 'bold' }}>
          {confirmSwitch?.name}
        </span>.
      </ConfirmDialog>

      {/* postpone */}
      <ConfirmDialog
        open={confirm?.kind === 'postpone' && !!confirmQueue}
        action="lùi lượt 10 phút"
        userName={person.name}
        icon={History}
        confirmLabel="Xác nhận lùi lượt"
        onConfirm={runConfirm}
        onClose={() => setConfirm(null)}
      >
        {confirmQueue && (
          <ul className="flex flex-col gap-2">
            <li>
              • Giữ nguyên số <strong className="text-ink">{ticketLabel(confirmQueue.prefix, confirmQueue.ticketNo)}</strong> ·{' '}
              {confirmQueue.service}.
            </li>
            <li>• 3 người phía sau sẽ được khám trước (khoảng 10 phút).</li>
            <li>• Mỗi hàng đợi chỉ được lùi lượt 1 lần.</li>
          </ul>
        )}
      </ConfirmDialog>

      {/* cancel current meet */}
      <ConfirmDialog
        open={confirm?.kind === 'cancelQueue' && !!confirmQueue}
        action="hủy lượt khám"
        userName={person.name}
        icon={CalendarX2}
        tone="danger"
        confirmLabel="Hủy lượt khám"
        onConfirm={runConfirm}
        onClose={() => setConfirm(null)}
      >
        {confirmQueue && (
          <p>
            Số <strong className="text-ink">{ticketLabel(confirmQueue.prefix, confirmQueue.ticketNo)}</strong> ·{' '}
            {confirmQueue.service} · {confirmQueue.room}. Số thứ tự sẽ bị hủy và{' '}
            <strong className="text-bad">không thể khôi phục</strong>.
          </p>
        )}
      </ConfirmDialog>
      
      {/* cancel next meet */}
      <ConfirmDialog
        open={confirm?.kind === 'cancelAppt' && !!confirmAppt}
        action="hủy lịch khám"
        userName={person.name}
        icon={CalendarX2}
        tone="danger"
        confirmLabel="Hủy lịch khám"
        onConfirm={runConfirm}
        onClose={() => setConfirm(null)}
      >
        {confirmAppt && (
          <p>
            <strong className="text-ink">{confirmAppt.slot}</strong> với {DOCTORS[confirmAppt.doctorId]?.name ?? confirmAppt.doctorName ?? 'Bác sĩ'} ·{' '}
            {confirmAppt.department}. Bạn sẽ cần đặt lịch mới nếu muốn khám lại.
          </p>
        )}
      </ConfirmDialog>
      
      {/* reschedule */}
      <ConfirmDialog
        open={confirm?.kind === 'resched' && !!confirmAppt}
        action="dời lịch khám"
        userName={person.name}
        icon={CalendarClock}
        confirmLabel="Xác nhận dời lịch"
        onConfirm={runConfirm}
        onClose={() => setConfirm(null)}
      >
        {confirmAppt && confirm?.kind === 'resched' && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
            <dt>Từ:</dt>
            <dd className="tabular text-ink-2 line-through">{confirmAppt.slot}</dd>
            <dt>Sang:</dt>
            <dd className="tabular font-bold text-ink">{confirm.slot}</dd>
            <dt>Bác sĩ:</dt>
            <dd>{DOCTORS[confirmAppt.doctorId]?.name ?? confirmAppt.doctorName ?? 'Bác sĩ'}</dd>
          </dl>
        )}
      </ConfirmDialog>
    </div>
  )
}
