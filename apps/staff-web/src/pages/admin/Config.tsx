import { useState } from 'react'
import { Check, Plus, Save, Settings2 } from 'lucide-react'
import type { ClinicCfg } from '../../admin/demo'
import { AdminHeader, Panel } from '../../admin/ui'
import type { AdminPageProps } from '../../admin/store'

const input = 'h-9 rounded-md border border-line bg-white px-2.5 text-[13px] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15'
const button = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50'

export default function Config({ user, store, notify, onLogout }: AdminPageProps) {
  const [draft, setDraft] = useState<ClinicCfg[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [department, setDepartment] = useState({ code: '', name: '' })
  const [clinic, setClinic] = useState({ code: '', name: '', dept_id: '', location: '' })
  const [service, setService] = useState({ code: '', name: '', category: 'CONSULTATION', estimated_duration_time: 15 })
  const clinics = draft ?? store.clinics
  const edit = (id: string, update: Partial<ClinicCfg>) =>
    setDraft((current) => (current ?? store.clinics).map((item) => item.id === id ? { ...item, ...update } : item))
  const pending = draft?.some((item) => {
    const current = store.clinics.find((clinicItem) => clinicItem.id === item.id)
    return !current || current.status !== item.status || current.maxQueue !== item.maxQueue ||
      current.maxWaitMin !== item.maxWaitMin ||
      [...current.services].sort().join(',') !== [...item.services].sort().join(',')
  }) ?? false

  const save = async () => {
    setBusy(true)
    try {
      await store.saveClinics(clinics)
      setDraft(null)
      notify('Đã lưu cấu hình phòng khám')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không thể lưu cấu hình')
    } finally {
      setBusy(false)
    }
  }

  const create = async (action: () => Promise<void>, reset: () => void, label: string) => {
    setBusy(true)
    try {
      await action()
      reset()
      notify(`Đã tạo ${label}`)
    } catch (error) {
      notify(error instanceof Error ? error.message : `Không thể tạo ${label}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-w-0 flex-1">
      <AdminHeader
        crumb="Quản trị / Cấu hình bệnh viện"
        title="Cấu hình bệnh viện"
        subtitle="Quản lý khoa, phòng khám, dịch vụ, ánh xạ và ngưỡng hàng đợi trong cơ sở dữ liệu"
        user={user}
        onLogout={onLogout}
        notify={notify}
        actions={draft && <button className={button} disabled={!pending || busy} onClick={() => void save()}><Save size={15} /> Lưu thay đổi</button>}
      />
      <div className="space-y-4 px-7 py-5">
        <div className="grid grid-cols-3 gap-4">
          <Panel title="Khoa" subtitle={`${store.departments.length} khoa`}>
            <form
              className="mb-3 grid grid-cols-[1fr_1.5fr_auto] gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                void create(
                  () => store.createDepartment(department.code.trim(), department.name.trim()),
                  () => setDepartment({ code: '', name: '' }),
                  'khoa',
                )
              }}
            >
              <input aria-label="Mã khoa" placeholder="Mã" required value={department.code} onChange={(e) => setDepartment({ ...department, code: e.target.value })} className={input} />
              <input aria-label="Tên khoa" placeholder="Tên khoa" required value={department.name} onChange={(e) => setDepartment({ ...department, name: e.target.value })} className={input} />
              <button className={button} disabled={busy} aria-label="Thêm khoa"><Plus size={15} /></button>
            </form>
            <ul className="divide-y divide-line text-[13px]">
              {store.departments.map((item) => <li key={item.id} className="flex justify-between gap-3 py-2"><span className="font-mono text-muted">{item.code}</span><span className="text-right font-medium">{item.name}</span></li>)}
              {!store.departments.length && <li className="py-2 text-muted">Chưa có dữ liệu khoa.</li>}
            </ul>
          </Panel>

          <Panel title="Loại dịch vụ" subtitle={`${store.services.length} dịch vụ`}>
            <form
              className="mb-3 grid grid-cols-2 gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                void create(
                  () => store.createService({
                    ...service,
                    code: service.code.trim(),
                    name: service.name.trim(),
                  }),
                  () => setService({ code: '', name: '', category: 'CONSULTATION', estimated_duration_time: 15 }),
                  'dịch vụ',
                )
              }}
            >
              <input aria-label="Mã dịch vụ" placeholder="Mã" required value={service.code} onChange={(e) => setService({ ...service, code: e.target.value })} className={input} />
              <input aria-label="Tên dịch vụ" placeholder="Tên dịch vụ" required value={service.name} onChange={(e) => setService({ ...service, name: e.target.value })} className={input} />
              <select aria-label="Nhóm dịch vụ" value={service.category} onChange={(e) => setService({ ...service, category: e.target.value })} className={input}>
                {['CONSULTATION', 'LAB', 'IMAGING'].map((value) => <option key={value}>{value}</option>)}
              </select>
              <input aria-label="Thời lượng định mức" type="number" min={1} required value={service.estimated_duration_time} onChange={(e) => setService({ ...service, estimated_duration_time: Number(e.target.value) })} className={input} />
              <button className={`${button} col-span-2 justify-center`} disabled={busy}><Plus size={15} /> Thêm dịch vụ</button>
            </form>
            <ul className="max-h-44 divide-y divide-line overflow-y-auto text-[13px]">
              {store.services.map((item) => <li key={item.id} className="flex justify-between gap-2 py-2"><span><span className="mr-2 font-mono text-muted">{item.code}</span>{item.name}</span><span className="text-muted">{item.normMin}p</span></li>)}
              {!store.services.length && <li className="py-2 text-muted">Chưa có dữ liệu dịch vụ.</li>}
            </ul>
          </Panel>

          <Panel title="Phòng khám" subtitle="Tạo phòng mới bằng mã và khoa">
            <form
              className="grid grid-cols-2 gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                void create(
                  () => store.createClinic({ ...clinic, code: clinic.code.trim(), name: clinic.name.trim(), location: clinic.location.trim() }),
                  () => setClinic({ code: '', name: '', dept_id: '', location: '' }),
                  'phòng khám',
                )
              }}
            >
              <input aria-label="Mã phòng khám" placeholder="Mã phòng" required value={clinic.code} onChange={(e) => setClinic({ ...clinic, code: e.target.value })} className={input} />
              <input aria-label="Tên phòng khám" placeholder="Tên phòng" required value={clinic.name} onChange={(e) => setClinic({ ...clinic, name: e.target.value })} className={input} />
              <select aria-label="Khoa" required value={clinic.dept_id} onChange={(e) => setClinic({ ...clinic, dept_id: e.target.value })} className={`${input} col-span-2`}>
                <option value="">Chọn khoa</option>
                {store.departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              <input aria-label="Vị trí" placeholder="Vị trí (không bắt buộc)" value={clinic.location} onChange={(e) => setClinic({ ...clinic, location: e.target.value })} className={`${input} col-span-2`} />
              <button className={`${button} col-span-2 justify-center`} disabled={busy || !store.departments.length}><Plus size={15} /> Thêm phòng khám</button>
            </form>
          </Panel>
        </div>

        <Panel
          title="Phòng khám, ánh xạ dịch vụ và ngưỡng hàng đợi"
          subtitle="Thay đổi trạng thái tiếp nhận, dịch vụ được phép chọn và ngưỡng cảnh báo."
          actions={draft && <button className={button} onClick={() => setDraft(null)}>Hủy</button>}
          bodyClass=""
        >
          <table className="w-full text-[12.5px]">
            <thead className="border-b border-line bg-slate-50/70">
              <tr>
                {['Phòng khám', 'Khoa', 'Bác sĩ', 'Trạng thái', 'Ngưỡng chờ', 'Ngưỡng phút', 'Dịch vụ'].map((label) => <th key={label} className="px-3 py-2 text-left text-[10.5px] font-semibold tracking-wide text-muted uppercase first:pl-5">{label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {clinics.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-2 pl-5"><div className="font-semibold text-ink">{item.name}</div><div className="font-mono text-[11px] text-muted">{item.id}</div></td>
                  <td className="px-3 text-slate-600">{store.departments.find((d) => d.id === item.dept)?.name ?? item.dept}</td>
                  <td className="px-3 text-slate-600">{item.doctor}</td>
                  <td className="px-3">
                    <select aria-label={`Trạng thái ${item.name}`} value={item.status} onChange={(e) => edit(item.id, { status: e.target.value as ClinicCfg['status'] })} className={input}>
                      <option value="active">Hoạt động</option><option value="paused">Tạm dừng</option>
                    </select>
                  </td>
                  <td className="px-3"><input aria-label={`Ngưỡng hàng chờ ${item.name}`} type="number" min={1} value={item.maxQueue} onChange={(e) => edit(item.id, { maxQueue: Number(e.target.value) })} className={`${input} w-20`} /></td>
                  <td className="px-3"><input aria-label={`Ngưỡng phút ${item.name}`} type="number" min={1} value={item.maxWaitMin} onChange={(e) => edit(item.id, { maxWaitMin: Number(e.target.value) })} className={`${input} w-20`} /></td>
                  <td className="px-3 pr-4">
                    <div className="flex max-w-[420px] flex-wrap gap-1.5">
                      {store.services.map((serviceItem) => {
                        const checked = item.services.includes(serviceItem.id)
                        return <button key={serviceItem.id} type="button" aria-pressed={checked} onClick={() => edit(item.id, { services: checked ? item.services.filter((id) => id !== serviceItem.id) : [...item.services, serviceItem.id] })} className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] ${checked ? 'border-brand bg-brand-soft text-brand' : 'border-line text-slate-500'}`}>{checked && <Check size={11} />}{serviceItem.name}</button>
                      })}
                    </div>
                  </td>
                </tr>
              ))}
              {!clinics.length && <tr><td colSpan={7} className="p-5 text-center text-muted">{store.loading ? 'Đang tải cấu hình…' : 'Chưa có phòng khám.'}</td></tr>}
            </tbody>
          </table>
        </Panel>
        <p className="flex items-start gap-2 text-[11.5px] text-muted"><Settings2 size={14} className="mt-0.5" /> Giờ hoạt động và định mức BHYT chưa được lưu trong schema vận hành hiện tại; giao diện không suy diễn các giá trị này.</p>
      </div>
    </div>
  )
}
