import { useEffect, useState } from 'react'
import { Download, LineChart, RefreshCw } from 'lucide-react'
import { AdminHeader, Panel, Select } from '../../admin/ui'
import type { AdminPageProps } from '../../admin/store'
import { getAdminAnalytics } from '../../api'

const RANGE = [
  { id: '1', label: 'Hôm nay' },
  { id: '7', label: '7 ngày' },
  { id: '30', label: '30 ngày' },
  { id: '365', label: '1 năm' },
]

export default function Analytics({ user, store, notify, onLogout }: AdminPageProps) {
  const [days, setDays] = useState('7')
  const [clinicId, setClinicId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [data, setData] = useState<Awaited<ReturnType<typeof getAdminAnalytics>> | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    getAdminAnalytics(Number(days), clinicId, serviceId)
      .then((result) => { if (active) setData(result) })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Không thể tải báo cáo')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [days, clinicId, serviceId, refreshKey, notify])

  const exportCsv = () => {
    if (!data) return
    const rows = [
      ['Khoảng', days, 'ngày'],
      ['Phòng khám', 'Tiếp nhận', 'Đang chờ', 'Đang phục vụ', 'Hoàn tất', 'Qua lượt', 'Đã hủy'],
      ...data.clinics.map((item) => [
        item.clinic_name, item.arrivals, item.waiting, item.serving, item.completed, item.skipped, item.cancelled,
      ]),
      [],
      ['Mốc thời gian', 'Tiếp nhận', 'Hoàn tất'],
      ...data.timeline.map((item) => [item.label, item.arrivals, item.completed]),
    ]
    const csv = `\uFEFF${rows.map((row) => row.map((field) => `"${String(field ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n')}`
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `bao-cao-hang-doi-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const metrics = [
    ['Lượt tiếp nhận', data?.arrivals ?? '—'],
    ['Hoàn tất', data?.completed ?? '—'],
    ['Qua lượt', data?.skipped ?? '—'],
    ['Đã hủy', data?.cancelled ?? '—'],
    ['Thời gian chờ TB', data?.avg_wait == null ? 'Chưa có' : `${data.avg_wait} phút`],
    ['Trung vị thời gian chờ', data?.median_wait == null ? 'Chưa có' : `${data.median_wait} phút`],
  ]

  return (
    <div className="min-w-0 flex-1">
      <AdminHeader
        crumb="Quản trị / Phân tích"
        title="Phân tích & báo cáo"
        subtitle="Thống kê theo thời điểm check-in và trạng thái lượt khám trong cơ sở dữ liệu"
        user={user}
        onLogout={onLogout}
        notify={notify}
        actions={<button className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold" onClick={exportCsv} disabled={!data}><Download size={15} /> Xuất CSV</button>}
      />
      <div className="space-y-4 px-7 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <Select<string> label="Khoảng thời gian" value={days} onChange={setDays} options={RANGE} />
          <Select<string> label="Phòng khám" value={clinicId} onChange={setClinicId} options={[{ id: '', label: 'Toàn viện' }, ...store.clinics.map((item) => ({ id: item.id, label: item.name }))]} />
          <Select<string> label="Loại dịch vụ" value={serviceId} onChange={setServiceId} options={[{ id: '', label: 'Tất cả dịch vụ' }, ...store.services.map((item) => ({ id: item.id, label: item.name }))]} />
          <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold" onClick={() => setRefreshKey((key) => key + 1)}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Làm mới
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {metrics.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line bg-white px-4 py-3.5">
              <div className="text-[12px] font-semibold text-slate-500">{label}</div>
              <div className="tabular mt-2 text-[25px] leading-none font-bold text-ink">{value}</div>
            </div>
          ))}
        </div>

        <Panel title="Xu hướng lượt khám" subtitle={days === '1' ? 'Phân bố theo giờ Việt Nam' : 'Phân bố theo ngày Việt Nam'} bodyClass="">
          {data?.timeline.length ? (
            <table className="w-full text-[13px]">
              <thead className="border-b border-line bg-slate-50/70">
                <tr><th className="px-5 py-2 text-left">Thời điểm</th><th className="px-3 py-2 text-right">Tiếp nhận</th><th className="px-5 py-2 text-right">Hoàn tất</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.timeline.map((item) => <tr key={item.label}><td className="py-2.5 pl-5 font-medium">{item.label}</td><td className="tabular px-3 text-right">{item.arrivals}</td><td className="tabular px-5 text-right">{item.completed}</td></tr>)}
              </tbody>
            </table>
          ) : (
            <div className="flex items-center gap-2 p-5 text-[13px] text-muted"><LineChart size={17} />{loading ? 'Đang tải dữ liệu…' : 'Chưa có dữ liệu trong khoảng thời gian này.'}</div>
          )}
        </Panel>
        <p className="text-[11.5px] text-muted">Không có dữ liệu về chi phí, doanh thu hoặc chấm công trong schema hiện tại nên báo cáo không tự suy diễn các chỉ số này.</p>
      </div>
    </div>
  )
}
