import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Lock, ScrollText, Search } from 'lucide-react'
import { AUDIT_ACTIONS, type AuditAction, type AuditEntry } from '../../admin/store'
import { AdminHeader, EmptyState, Panel, Select } from '../../admin/ui'
import type { AdminPageProps } from '../../admin/store'
import { getAdminAudit } from '../../api'
import { Modal, btn } from '../../components/ui'

type Range = '1' | '7' | '30' | 'all'
const PAGE = 12
const KNOWN_ACTIONS = new Set<string>(Object.keys(AUDIT_ACTIONS))
const fmt = (value: number) => new Date(value).toLocaleString('vi-VN')

export default function AuditLog({ user, notify, onLogout }: AdminPageProps) {
  const [query, setQuery] = useState('')
  const [range, setRange] = useState<Range>('7')
  const [action, setAction] = useState<AuditAction | 'all'>('all')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<AuditEntry[]>([])
  const [open, setOpen] = useState<AuditEntry | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    getAdminAudit(range === 'all' ? 3650 : Number(range), action, query)
      .then((result) => {
        if (!active) return
        setRows(result.map((item) => ({
          ...item,
          ts: new Date(item.ts).getTime(),
          action: KNOWN_ACTIONS.has(item.action) ? item.action as AuditAction : 'update',
        })))
        setPage(1)
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Không thể tải nhật ký')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [range, action, query, notify])

  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const currentPage = Math.min(page, pages)
  const visible = rows.slice((currentPage - 1) * PAGE, currentPage * PAGE)
  const th = 'px-3 py-2 text-left text-[10.5px] font-semibold tracking-wide text-muted uppercase'

  return (
    <div className="min-w-0 flex-1">
      <AdminHeader crumb="Quản trị / Nhật ký hệ thống" title="Nhật ký hệ thống" subtitle="Sự kiện được ghi từ API và lưu trong cơ sở dữ liệu" user={user} onLogout={onLogout} notify={notify} />
      <div className="space-y-4 px-7 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex h-9 w-72 items-center gap-2 rounded-lg border border-line bg-white px-3 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
            <Search size={15} className="text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm người, đối tượng, mã…" className="w-full bg-transparent text-[13px] outline-none" />
          </label>
          <div className="flex gap-2">
            <Select<Range> label="Khoảng thời gian" value={range} onChange={setRange} options={[{ id: '1', label: '24 giờ' }, { id: '7', label: '7 ngày' }, { id: '30', label: '30 ngày' }, { id: 'all', label: 'Tối đa 10 năm' }]} />
            <Select<AuditAction | 'all'> label="Hành động" value={action} onChange={setAction} options={[{ id: 'all', label: 'Tất cả hành động' }, ...(Object.keys(AUDIT_ACTIONS) as AuditAction[]).map((id) => ({ id, label: AUDIT_ACTIONS[id].label }))]} />
          </div>
        </div>

        <Panel title="Sự kiện đã lưu" subtitle={`${rows.length} sự kiện phù hợp`} bodyClass="" actions={<span className="inline-flex items-center gap-1 text-[12px] text-muted"><Lock size={12} /> Nhật ký không cho sửa/xóa</span>}>
          {visible.length ? (
            <table className="w-full table-fixed text-[12.5px]">
              <thead className="border-b border-line bg-slate-50/70"><tr><th className={`${th} pl-5`}>Thời gian</th><th className={th}>Người thực hiện</th><th className={th}>Hành động</th><th className={th}>Đối tượng</th><th className={`${th} pr-5`}>Thay đổi</th></tr></thead>
              <tbody className="divide-y divide-line">
                {visible.map((item) => (
                  <tr key={item.id} onClick={() => setOpen(item)} className="cursor-pointer hover:bg-slate-50">
                    <td className="tabular py-2 pl-5 text-slate-600">{fmt(item.ts)}</td>
                    <td className="px-3"><div className="truncate font-semibold">{item.actor}</div><div className="truncate text-[11px] text-muted">{item.actorRole}</div></td>
                    <td className="px-3"><span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${AUDIT_ACTIONS[item.action].cls}`}>{AUDIT_ACTIONS[item.action].label}</span></td>
                    <td className="px-3"><div className="truncate font-medium">{item.entity}</div><div className="truncate text-[11px] text-muted">{item.entityType}</div></td>
                    <td className="truncate px-3 pr-5 text-slate-600">{item.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <EmptyState title={loading ? 'Đang tải nhật ký…' : 'Không có sự kiện phù hợp'} text={loading ? '' : 'Thử mở rộng khoảng thời gian hoặc xóa bộ lọc.'} icon={<ScrollText size={18} />} />}
          {rows.length > 0 && (
            <div className="flex items-center justify-between border-t border-line px-5 py-2.5 text-[12px] text-muted">
              <span>Hiển thị {(currentPage - 1) * PAGE + 1}–{(currentPage - 1) * PAGE + visible.length} / {rows.length}</span>
              <div className="flex items-center gap-1">
                <button aria-label="Trang trước" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} className="grid size-8 place-items-center rounded-md hover:bg-slate-100 disabled:opacity-35"><ChevronLeft size={15} /></button>
                <span className="tabular px-1 font-semibold">{currentPage} / {pages}</span>
                <button aria-label="Trang sau" disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)} className="grid size-8 place-items-center rounded-md hover:bg-slate-100 disabled:opacity-35"><ChevronRight size={15} /></button>
              </div>
            </div>
          )}
        </Panel>
      </div>

      {open && <Modal title="Chi tiết sự kiện" subtitle={`${open.id} · ${fmt(open.ts)}`} icon={<ScrollText size={18} />} width={560} onClose={() => setOpen(null)} footer={<button className={`${btn.base} ${btn.primary}`} onClick={() => setOpen(null)}>Đóng</button>}>
        <dl className="grid grid-cols-2 gap-3 text-[13px]">
          {[
            ['Người thực hiện', `${open.actor} · ${open.actorRole}`],
            ['Hành động', AUDIT_ACTIONS[open.action].label],
            ['Loại đối tượng', open.entityType],
            ['Đối tượng', open.entity],
          ].map(([label, value]) => <div key={label}><dt className="text-[11px] text-muted">{label}</dt><dd className="font-medium">{value}</dd></div>)}
        </dl>
        <p className="mt-4 text-[13px] text-slate-700">{open.details}</p>
        {!!open.changes?.length && <table className="mt-3 w-full text-[12.5px]"><thead><tr className="border-b border-line text-left text-muted"><th className="py-2">Trường</th><th>Trước</th><th>Sau</th></tr></thead><tbody className="divide-y divide-line">{open.changes.map((item) => <tr key={item.field}><td className="py-2">{item.field}</td><td>{item.before}</td><td className="font-semibold">{item.after}</td></tr>)}</tbody></table>}
      </Modal>}
    </div>
  )
}
