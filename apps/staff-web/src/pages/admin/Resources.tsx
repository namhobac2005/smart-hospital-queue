import { useEffect, useState } from 'react'
import { CalendarDays, Trash2 } from 'lucide-react'
import { AdminHeader, EmptyState, Panel, Select } from '../../admin/ui'
import type { AdminPageProps } from '../../admin/store'
import { createAdminSchedule, deleteAdminSchedule, getAdminSchedules, type AdminSchedule } from '../../api'

const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const input = 'h-9 rounded-md border border-line bg-white px-2.5 text-[13px] outline-none focus:border-brand'

export default function Resources({ user, users, store, notify, onLogout }: AdminPageProps) {
  const [date, setDate] = useState(today())
  const [clinicId, setClinicId] = useState('')
  const [rows, setRows] = useState<AdminSchedule[]>([])
  const [staffId, setStaffId] = useState('')
  const [targetClinicId, setTargetClinicId] = useState('')
  const [startsAt, setStartsAt] = useState('07:00')
  const [endsAt, setEndsAt] = useState('15:00')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const eligibleStaff = users.filter((item) => ['nurse', 'headnurse', 'staff'].includes(item.role) && item.status === 'active' && item.id)

  const reload = () => {
    setLoading(true)
    getAdminSchedules(date, clinicId)
      .then(setRows)
      .catch((error: unknown) => notify(error instanceof Error ? error.message : 'Không thể tải lịch làm việc'))
      .finally(() => setLoading(false))
  }
  useEffect(reload, [date, clinicId])

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!staffId || !targetClinicId) return
    setSaving(true)
    try {
      await createAdminSchedule({
        staff_id: staffId,
        clinic_id: targetClinicId,
        work_date: date,
        starts_at: startsAt,
        ends_at: endsAt,
      })
      notify('Đã xếp ca làm việc')
      reload()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không thể xếp ca')
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: string) => {
    try {
      await deleteAdminSchedule(id)
      setRows((current) => current.filter((item) => item.schedule_id !== id))
      notify('Đã hủy ca làm việc')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không thể hủy ca')
    }
  }

  const activeClinics = store.clinics.filter((clinic) => clinic.status === 'active')
  const th = 'px-3 py-2 text-left text-[10.5px] font-semibold tracking-wide text-muted uppercase'

  return (
    <div className="min-w-0 flex-1">
      <AdminHeader crumb="Quản trị / Nguồn lực & công suất" title="Nguồn lực & công suất" subtitle="Quản lý lịch ca nhân viên và xem tình trạng phòng khám đang hoạt động" user={user} onLogout={onLogout} notify={notify} />
      <div className="space-y-4 px-7 py-5">
        <div className="grid grid-cols-3 gap-3">
          {[
            ['Phòng khám hoạt động', activeClinics.length],
            ['Nhân viên hoạt động', eligibleStaff.length],
            ['Ca trong ngày', rows.length],
          ].map(([label, value]) => <div key={label} className="rounded-xl border border-line bg-white px-4 py-3"><div className="text-[12px] font-semibold text-muted">{label}</div><div className="tabular mt-1 text-[25px] font-bold">{value}</div></div>)}
        </div>

        <Panel title="Xếp lịch làm việc" subtitle="Lịch được lưu theo nhân viên, phòng khám, ngày và khung giờ">
          <form onSubmit={(event) => void save(event)} className="grid grid-cols-6 gap-2">
            <label className="text-[11px] font-semibold text-muted">Ngày<input required type="date" value={date} onChange={(event) => setDate(event.target.value)} className={`${input} mt-1 block w-full`} /></label>
            <label className="text-[11px] font-semibold text-muted">Nhân viên<select required value={staffId} onChange={(event) => setStaffId(event.target.value)} className={`${input} mt-1 block w-full`}><option value="">Chọn nhân viên</option>{eligibleStaff.map((item) => <option key={item.id} value={item.id}>{item.fullName} · {item.username}</option>)}</select></label>
            <label className="text-[11px] font-semibold text-muted">Phòng khám<select required value={targetClinicId} onChange={(event) => setTargetClinicId(event.target.value)} className={`${input} mt-1 block w-full`}><option value="">Chọn phòng</option>{activeClinics.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="text-[11px] font-semibold text-muted">Bắt đầu<input required type="time" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className={`${input} mt-1 block w-full`} /></label>
            <label className="text-[11px] font-semibold text-muted">Kết thúc<input required type="time" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className={`${input} mt-1 block w-full`} /></label>
            <button disabled={saving || !eligibleStaff.length || !activeClinics.length} className="mt-4 h-9 rounded-lg bg-brand px-3 text-[13px] font-semibold text-white disabled:opacity-50">{saving ? 'Đang lưu…' : 'Xếp ca'}</button>
          </form>
          {!eligibleStaff.length && <p className="mt-3 text-[12px] text-amber-700">Chưa có tài khoản nhân viên được kích hoạt để xếp lịch.</p>}
        </Panel>

        <Panel title="Lịch ca" subtitle="Ca đã xếp trong ngày được chọn" actions={
          <div className="flex items-center gap-2">
            <Select<string> label="Lọc phòng" value={clinicId} onChange={setClinicId} options={[{ id: '', label: 'Tất cả phòng' }, ...store.clinics.map((item) => ({ id: item.id, label: item.name }))]} />
            <CalendarDays size={16} className="text-muted" />
          </div>
        } bodyClass="">
          {rows.length ? <table className="w-full text-[13px]"><thead className="border-b border-line bg-slate-50/70"><tr>{['Nhân viên', 'Tài khoản', 'Phòng khám', 'Ngày', 'Ca làm việc', ''].map((label) => <th key={label} className={th}>{label}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.schedule_id}><td className="py-2.5 pl-5 font-semibold">{row.full_name}</td><td className="px-3 text-muted">{row.username}</td><td className="px-3">{row.clinic_name}</td><td className="px-3 tabular">{String(row.work_date).slice(0, 10)}</td><td className="px-3 tabular">{row.starts_at}–{row.ends_at}</td><td className="px-3 text-right"><button title="Hủy ca" onClick={() => void remove(row.schedule_id)} className="rounded p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button></td></tr>)}</tbody></table> : <EmptyState title={loading ? 'Đang tải lịch…' : 'Chưa có ca làm việc'} text={loading ? '' : 'Hãy chọn ngày khác hoặc thêm ca làm việc mới.'} />}
        </Panel>
        <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-[12px] text-muted">Dữ liệu chấm công và thời gian sử dụng phòng chưa được kết nối; không thể tính mức sử dụng công suất thực tế.</p>
      </div>
    </div>
  )
}
