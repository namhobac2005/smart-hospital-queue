import { useEffect, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'
import { AdminHeader, Panel, Select } from '../../admin/ui'
import type { AdminPageProps } from '../../admin/store'
import { getAdminAnalytics } from '../../api'

const RANGE_OPTIONS = [
  { id: '1', label: 'Hôm nay' },
  { id: '7', label: '7 ngày qua' },
  { id: '30', label: '30 ngày qua' },
]

export default function Overview({ user, store, notify, onLogout }: AdminPageProps) {
  const [days, setDays] = useState('1')
  const [clinicId, setClinicId] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [data, setData] = useState<Awaited<ReturnType<typeof getAdminAnalytics>> | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    getAdminAnalytics(Number(days), clinicId)
      .then((result) => { if (active) setData(result) })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Không thể tải số liệu vận hành')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [days, clinicId, notify, refreshKey])

  const metrics = [
    ['Lượt tiếp nhận', data?.arrivals ?? '—'],
    ['Đang chờ', data?.waiting ?? '—'],
    ['Đang phục vụ', data?.serving ?? '—'],
    ['Hoàn tất', data?.completed ?? '—'],
    ['Thời gian chờ trung bình', data?.avg_wait == null ? 'Chưa có' : `${data.avg_wait} phút`],
  ]

  return (
    <div className="min-w-0 flex-1">
      <AdminHeader
        crumb="Quản trị / Tổng quan"
        title="Tổng quan bệnh viện"
        subtitle="Tổng hợp lượt khám và trạng thái hàng đợi từ dữ liệu vận hành"
        user={user}
        onLogout={onLogout}
        notify={notify}
      />
      <div className="space-y-4 px-7 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Select<string>
              label="Khoảng thời gian"
              value={days}
              onChange={setDays}
              options={RANGE_OPTIONS}
            />
            <Select<string>
              label="Phòng khám"
              value={clinicId}
              onChange={setClinicId}
              options={[{ id: '', label: 'Toàn viện' }, ...store.clinics.map((clinic) => ({ id: clinic.id, label: clinic.name }))]}
            />
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Cập nhật
          </button>
        </div>

        <div className="grid grid-cols-5 gap-3">
          {metrics.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line bg-white px-4 py-3.5">
              <div className="text-[12px] font-semibold text-slate-500">{label}</div>
              <div className="tabular mt-2 text-[26px] leading-none font-bold text-ink">{value}</div>
            </div>
          ))}
        </div>

        <Panel title="Lượt khám theo phòng" subtitle="Đếm từ queue_entries, không sử dụng số liệu minh họa" bodyClass="">
          {data?.clinics.length ? (
            <table className="w-full text-[13px]">
              <thead className="border-b border-line bg-slate-50/70">
                <tr>
                  {['Phòng khám', 'Tiếp nhận', 'Đang chờ', 'Đang phục vụ', 'Hoàn tất', 'Qua lượt', 'Đã hủy'].map((label) => (
                    <th key={label} className="px-3 py-2 text-left text-[10.5px] font-semibold tracking-wide text-muted uppercase first:pl-5 last:pr-5">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.clinics.map((clinic) => (
                  <tr key={clinic.clinic_id}>
                    <td className="py-2.5 pr-3 pl-5 font-semibold text-ink">{clinic.clinic_name}</td>
                    <td className="tabular px-3">{clinic.arrivals}</td>
                    <td className="tabular px-3">{clinic.waiting}</td>
                    <td className="tabular px-3">{clinic.serving}</td>
                    <td className="tabular px-3">{clinic.completed}</td>
                    <td className="tabular px-3">{clinic.skipped}</td>
                    <td className="tabular px-3 pr-5">{clinic.cancelled}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="flex items-start gap-3 p-5 text-[13px] text-slate-600">
              <Activity size={18} className="mt-0.5 text-slate-400" />
              {loading ? 'Đang tải dữ liệu…' : 'Chưa có lượt khám trong khoảng thời gian này.'}
            </div>
          )}
        </Panel>
        <p className="text-[11.5px] text-muted">
          Cập nhật lần cuối: {data ? new Date(data.updated_at).toLocaleString('vi-VN') : '—'}.
          Dữ liệu chỉ phản ánh các lượt có thời điểm tiếp nhận trong khoảng đã chọn.
        </p>
      </div>
    </div>
  )
}
