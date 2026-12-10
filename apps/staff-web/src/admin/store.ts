import { useEffect, useState } from 'react'
import { type Role, type User } from '../data'
import type { ClinicCfg } from './demo'
import { FEATURES, type Action, type Matrix, type Permissions } from './access'
import {
  getAdminConfiguration,
  getAdminRoles,
  createAdminClinic,
  createAdminDepartment,
  createAdminService,
  saveAdminClinic,
  saveAdminRolePermissions,
} from '../api'

export type AuditAction = 'login' | 'create' | 'update' | 'lock' | 'unlock' | 'credential' | 'config' | 'permission' | 'queue'

export const AUDIT_ACTIONS: Record<AuditAction, { label: string; cls: string }> = {
  login: { label: 'Đăng nhập', cls: 'bg-slate-100 text-slate-700' },
  create: { label: 'Tạo mới', cls: 'bg-emerald-50 text-emerald-700' },
  update: { label: 'Cập nhật', cls: 'bg-brand-soft text-brand' },
  lock: { label: 'Khóa', cls: 'bg-red-50 text-red-700' },
  unlock: { label: 'Mở khóa', cls: 'bg-emerald-50 text-emerald-700' },
  credential: { label: 'Khôi phục truy cập', cls: 'bg-amber-50 text-amber-800' },
  config: { label: 'Cấu hình', cls: 'bg-violet-50 text-violet-700' },
  permission: { label: 'Phân quyền', cls: 'bg-violet-50 text-violet-700' },
  queue: { label: 'Điều phối hàng đợi', cls: 'bg-orange-50 text-orange-700' },
}

export type AuditEntry = {
  id: string
  ts: number
  actor: string
  actorRole: string
  action: AuditAction
  entityType: string
  entity: string
  details: string
  changes?: { field: string; before: string; after: string }[]
  ip: string
}

export type GuardianRecord = {
  code: string
  fullName: string
  birthYear: number
  guardianName: string
  guardianRelation: string
  guardianPhone: string
  createdAt: string
  status: 'active' | 'locked'
}

export function useAdminStore(actor: User | null, notify: (message: string) => void) {
  const [clinics, setClinics] = useState<ClinicCfg[]>([])
  const [departments, setDepartments] = useState<{ id: string; code: string; name: string }[]>([])
  const [services, setServices] = useState<{ id: string; code: string; name: string; category: string; normMin: number }[]>([])
  const emptyMatrix: Matrix = {
    queue_board: [],
    queue_coord: [],
    emr: [],
    cls: [],
    overview: [],
    analytics: [],
    resources: [],
    accounts: [],
    roles: [],
    config: [],
    audit: [],
  }
  const [perms, setPerms] = useState<Permissions>({
    admin: structuredClone(emptyMatrix),
    headnurse: structuredClone(emptyMatrix),
    nurse: structuredClone(emptyMatrix),
    staff: structuredClone(emptyMatrix),
    doctor: structuredClone(emptyMatrix),
    patient: structuredClone(emptyMatrix),
  })
  const [roleIds, setRoleIds] = useState<Partial<Record<Role, string>>>({})
  const [records, setRecords] = useState<GuardianRecord[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (actor?.role !== 'admin') return
    let active = true
    setLoading(true)
    Promise.all([getAdminConfiguration(), getAdminRoles()])
      .then(([configuration, roles]) => {
        if (!active) return
        setDepartments(configuration.departments.map((item) => ({
          id: item.dept_id,
          code: item.code,
          name: item.name,
        })))
        setServices(configuration.services.map((item) => ({
          id: item.service_type_id,
          code: item.code,
          name: item.name,
          category: item.category,
          normMin: item.estimated_duration_time,
        })))
        setClinics(configuration.clinics.map((item) => ({
          id: item.clinic_id,
          name: item.name,
          dept: item.dept_id,
          doctor: item.doctor_names,
          hours: 'Chưa cấu hình',
          services: item.service_ids,
          maxQueue: item.max_queue,
          maxWaitMin: item.max_wait_minutes,
          status: item.status === 'ACTIVE' ? 'active' : 'paused',
        })))
        const mapping: Partial<Record<Role, string>> = {}
        const next = {} as Permissions
        for (const role of roles) {
          const key = role.name.toLowerCase().replace(/[^a-z]/g, '') as Role
          if (!['admin', 'headnurse', 'nurse', 'staff', 'doctor', 'patient'].includes(key)) continue
          mapping[key] = role.id
          const matrix = structuredClone(emptyMatrix)
          for (const code of role.permissions) {
            const [feature, action] = code.split(':')
            const entry = matrix[feature as keyof Matrix]
            if (entry && ['view', 'create', 'edit', 'admin'].includes(action) && !entry.includes(action as Action))
              entry.push(action as Action)
          }
          next[key] = matrix
        }
        setRoleIds(mapping)
        setPerms((previous) => ({ ...previous, ...next }))
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Không thể tải dữ liệu quản trị')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [actor?.id, actor?.role])

  return {
    clinics,
    departments,
    services,
    perms,
    roleIds,
    records,
    loading,
    saveClinics: async (next: ClinicCfg[]) => {
      const changed = next.filter((clinic) => {
        const old = clinics.find((item) => item.id === clinic.id)
        return !old || old.status !== clinic.status || old.maxQueue !== clinic.maxQueue ||
          old.maxWaitMin !== clinic.maxWaitMin ||
          [...old.services].sort().join(',') !== [...clinic.services].sort().join(',')
      })
      await Promise.all(changed.map((clinic) => saveAdminClinic(clinic.id, {
        status: clinic.status === 'active' ? 'ACTIVE' : 'INACTIVE',
        service_ids: clinic.services,
        max_queue: clinic.maxQueue,
        max_wait_minutes: clinic.maxWaitMin,
      })))
      setClinics(next)
    },
    createDepartment: async (code: string, name: string) => {
      const item = await createAdminDepartment({ code, name })
      setDepartments((current) => [...current, { id: item.dept_id, code: item.code, name: item.name }])
    },
    createClinic: async (value: { code: string; name: string; dept_id: string; location?: string }) => {
      const item = await createAdminClinic(value)
      setClinics((current) => [...current, {
        id: item.clinic_id,
        name: item.name,
        dept: item.dept_id,
        doctor: 'Chưa phân công',
        hours: 'Chưa cấu hình',
        services: [],
        maxQueue: 15,
        maxWaitMin: 30,
        status: 'active',
      }])
    },
    createService: async (value: { code: string; name: string; category: string; estimated_duration_time: number }) => {
      const item = await createAdminService(value)
      setServices((current) => [...current, {
        id: item.service_type_id,
        code: item.code,
        name: item.name,
        category: item.category,
        normMin: item.estimated_duration_time,
      }])
    },
    savePermissions: async (role: Role, matrix: Matrix) => {
      const id = roleIds[role]
      if (!id) throw new Error('Vai trò này chưa được cấu hình trong cơ sở dữ liệu')
      const permissions = FEATURES.flatMap((feature) =>
        matrix[feature.id].map((action) => `${feature.id}:${action}`),
      )
      await saveAdminRolePermissions(id, permissions)
      setPerms((current) => ({ ...current, [role]: matrix }))
    },
    saveRecord: (r: GuardianRecord) => setRecords((rs) => rs.map((x) => (x.code === r.code ? r : x))),
  }
}

export type AdminStore = ReturnType<typeof useAdminStore>

import type { Page } from '../components/Sidebar'

export type AdminPageProps = {
  user: User
  users: User[]
  store: AdminStore
  roomIds: string[]
  notify: (m: string) => void
  onLogout: () => void
  onNavigate: (p: Page) => void
}
