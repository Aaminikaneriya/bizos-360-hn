'use client'

import {
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  Plus,
  Search,
  Star,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Panel } from '@/components/dashboard/panel'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import {
  EMPLOYMENT_TYPES,
  HR_DEPARTMENTS,
  HR_STATUSES,
  type HrDirectoryItem,
  type HrSummaryPayload,
} from '@/lib/hr-data'
import { cn } from '@/lib/utils'
import { EmployeeRegisterDialog, type RegisterEmployeePayload } from './employee-register-dialog'

type HrTab = 'directory' | 'departments' | 'onboarding' | 'leaves'

type DepartmentRow = {
  department: string
  headcount: number
  activeCount: number
  onLeaveCount: number
  designations: string[]
  leadName: string
  monthlyBudget: number | null
}

const statusStyles: Record<string, string> = {
  Active: 'bg-secondary text-primary',
  Remote: 'bg-muted text-foreground',
  'On Leave': 'bg-gold-soft text-gold-foreground',
  Invited: 'bg-gold-soft/70 text-gold-foreground',
  Inactive: 'bg-muted text-muted-foreground',
  Resigned: 'bg-destructive/10 text-destructive',
}

function moneyFmt(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function HrWorkspace() {
  const session = useSession()
  const isOwner = session.membership?.role === 'Owner'

  const [tab, setTab] = useState<HrTab>('directory')
  const [summary, setSummary] = useState<HrSummaryPayload | null>(null)
  const [employees, setEmployees] = useState<HrDirectoryItem[]>([])
  const [allManagers, setAllManagers] = useState<HrDirectoryItem[]>([])
  const [departments, setDepartments] = useState<DepartmentRow[]>([])
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [deptFilter, setDeptFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sortBy, setSortBy] = useState('joined')
  const [page, setPage] = useState(1)

  const [registerOpen, setRegisterOpen] = useState(false)
  const [leaveActionId, setLeaveActionId] = useState<string | null>(null)
  const { message, notify, dismiss } = useToast()

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q)
      setPage(1)
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  const loadData = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      limit: '10',
      sortBy,
    })
    if (debouncedQ) params.set('q', debouncedQ)
    if (deptFilter !== 'all') params.set('department', deptFilter)
    if (statusFilter !== 'all') params.set('status', statusFilter)
    if (typeFilter !== 'all') params.set('employmentType', typeFilter)

    const [sumRes, empRes, mgrRes, deptRes] = await Promise.all([
      apiFetch<HrSummaryPayload>('/api/hr/summary'),
      apiFetch<{
        employees: HrDirectoryItem[]
        pagination: { page: number; limit: number; total: number; totalPages: number }
      }>(`/api/hr/employees?${params.toString()}`),
      apiFetch<{ employees: HrDirectoryItem[] }>('/api/hr/employees?limit=100'),
      apiFetch<{ departments: DepartmentRow[] }>('/api/hr/departments'),
    ])
    return { sumRes, empRes, mgrRes, deptRes }
  }, [page, sortBy, debouncedQ, deptFilter, statusFilter, typeFilter])

  const reload = useCallback(async () => {
    setError(null)
    try {
      const next = await loadData()
      setSummary(next.sumRes)
      setEmployees(next.empRes.employees)
      setPagination(next.empRes.pagination)
      setAllManagers(next.mgrRes.employees)
      setDepartments(next.deptRes.departments)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load HR workspace.')
    } finally {
      setLoading(false)
    }
  }, [loadData])

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let active = true
    loadData()
      .then((next) => {
        if (!active) return
        setSummary(next.sumRes)
        setEmployees(next.empRes.employees)
        setPagination(next.empRes.pagination)
        setAllManagers(next.mgrRes.employees)
        setDepartments(next.deptRes.departments)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof ApiClientError ? err.message : 'Unable to load HR workspace.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, loadData])

  const perms = summary?.permissions ?? {
    tier: 'employee' as const,
    canViewAll: false,
    canManageHr: false,
    canManageComp: false,
    canDelete: false,
    canApproveLeave: false,
    canReviewPerformance: false,
    canManageRoles: false,
  }

  async function handleRegister(payload: RegisterEmployeePayload) {
    const res = await apiFetch<{ employeeCode: string; name: string }>('/api/hr/employees', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    notify(`Registered ${res.name} (${res.employeeCode}).`)
    await reload()
  }

  async function handleLeaveDecision(id: string, status: 'approved' | 'declined') {
    setLeaveActionId(id)
    try {
      await apiFetch(`/api/attendance/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      notify(`Leave request ${status}.`)
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Failed to update leave request.')
    } finally {
      setLeaveActionId(null)
    }
  }

  const onboardingRows = allManagers.filter((m) => m.onboardingTotal > 0 || m.status === 'Invited')

  return (
    <div className="flex flex-col gap-6">
      <ToastBanner message={message} onDismiss={dismiss} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            People Operations · {perms.tier.toUpperCase()} View
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            HR &amp; Employee Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Unified employee records synced with Team, Attendance, Leave, Documents, Performance, and Payroll.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/attendance"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <CalendarClock className="size-4 text-muted-foreground" aria-hidden="true" />
            Attendance &amp; Leave
          </Link>
          {perms.canManageHr ? (
            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <Plus className="size-4" aria-hidden="true" />
              Register Employee
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {perms.canViewAll ? 'Total Headcount' : 'My Profile'}
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary">
              <Users className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {summary?.counts.total ?? (loading ? '—' : 0)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary?.counts.active ?? 0} active · {summary?.counts.remote ?? 0} remote ·{' '}
            {summary?.counts.onLeave ?? 0} on leave
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Pending Leave Requests</span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-gold-soft text-gold-foreground">
              <CalendarClock className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {summary?.counts.pendingLeaves ?? (loading ? '—' : 0)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary?.counts.invited ?? 0} invited · {summary?.counts.resigned ?? 0} resigned
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Onboarding Progress</span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary">
              <ClipboardCheck className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {loading ? '—' : `${summary?.counts.onboardingAvgPct ?? 0}%`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Avg rating:{' '}
            {summary?.counts.avgPerformanceRating !== null && summary?.counts.avgPerformanceRating !== undefined
              ? `${summary.counts.avgPerformanceRating} / 5`
              : 'No reviews yet'}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {perms.canManageComp ? 'Monthly Payroll Base' : 'Annual Leave Left'}
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary">
              {perms.canManageComp ? (
                <Wallet className="size-4" aria-hidden="true" />
              ) : (
                <UserCheck className="size-4" aria-hidden="true" />
              )}
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
            {perms.canManageComp
              ? summary?.counts.monthlyPayrollCommitment !== null &&
                summary?.counts.monthlyPayrollCommitment !== undefined
                ? moneyFmt(summary.counts.monthlyPayrollCommitment)
                : loading
                  ? '—'
                  : '$0'
              : `${employees[0]?.annualLeaveRemaining ?? 0} days`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {perms.canManageComp ? 'Active basic salary + allowances' : 'Remaining for current year'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { id: 'directory', label: 'Employee Directory', icon: Users },
            { id: 'departments', label: 'Departments', icon: Building2 },
            { id: 'onboarding', label: 'Onboarding & Checklists', icon: ClipboardCheck },
            { id: 'leaves', label: `Leave Queue (${summary?.counts.pendingLeaves ?? 0})`, icon: CalendarClock },
          ] as const
        ).map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </div>

      {tab === 'directory' ? (
        <Panel title="Employee Directory" description="Search, filter, and open unified employee profiles.">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, EMP ID, email, role…"
                className="h-10 w-full rounded-xl border border-border bg-background pr-3 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none"
              />
            </div>

            <Select
              value={deptFilter}
              onValueChange={(v) => {
                if (v) {
                  setDeptFilter(v)
                  setPage(1)
                }
              }}
            >
              <SelectTrigger className="h-10 rounded-xl border-border bg-background">
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {HR_DEPARTMENTS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                if (v) {
                  setStatusFilter(v)
                  setPage(1)
                }
              }}
            >
              <SelectTrigger className="h-10 rounded-xl border-border bg-background">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {HR_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex gap-2">
              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  if (v) {
                    setTypeFilter(v)
                    setPage(1)
                  }
                }}
              >
                <SelectTrigger className="h-10 flex-1 rounded-xl border-border bg-background">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  {EMPLOYMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sortBy} onValueChange={(v) => v && setSortBy(v)}>
                <SelectTrigger className="h-10 w-[108px] rounded-xl border-border bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="joined">Newest</SelectItem>
                  <SelectItem value="name">Name</SelectItem>
                  <SelectItem value="code">EMP ID</SelectItem>
                  <SelectItem value="department">Dept</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3 py-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : employees.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
              <Users className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-foreground">No employees match your filters</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try clearing filters or register a new employee record.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                    <th className="py-3 pr-4">Employee</th>
                    <th className="px-3 py-3">ID</th>
                    <th className="px-3 py-3">Department &amp; Type</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Onboarding</th>
                    <th className="px-3 py-3">Leave Left</th>
                    <th className="px-3 py-3">Rating</th>
                    <th className="py-3 pl-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {employees.map((emp) => (
                    <tr key={emp.membershipId} className="transition-colors hover:bg-muted/40">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                            {emp.initials}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">{emp.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{emp.designation}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{emp.employeeCode}</td>
                      <td className="px-3 py-3">
                        <p className="text-xs font-medium text-foreground">{emp.department}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {emp.employmentType} · {emp.workMode}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold',
                            statusStyles[emp.status] || statusStyles.Active,
                          )}
                        >
                          {emp.status}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${emp.onboardingPct}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {emp.onboardingPct}%
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs tabular-nums text-foreground">
                        {emp.annualLeaveRemaining}d
                      </td>
                      <td className="px-3 py-3">
                        {emp.avgRating !== null ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-gold-foreground">
                            <Star className="size-3 fill-current" aria-hidden="true" />
                            {emp.avgRating}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <Link
                          href={`/hr/${emp.membershipId}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/60"
                        >
                          <Eye className="size-3.5" aria-hidden="true" />
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 ? (
            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground sm:flex-row">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} employees)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
        </Panel>
      ) : null}

      {tab === 'departments' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {departments.map((d) => (
            <div key={d.department} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{d.department}</h3>
                  <p className="text-xs text-muted-foreground">Lead: {d.leadName}</p>
                </div>
                <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-xs font-semibold text-primary">
                  {d.headcount} members
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {d.designations.map((roleName) => (
                  <span key={roleName} className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    {roleName}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                <span className="text-muted-foreground">
                  {d.activeCount} active · {d.onLeaveCount} on leave
                </span>
                {d.monthlyBudget !== null ? (
                  <span className="font-mono font-semibold text-foreground">{moneyFmt(d.monthlyBudget)}/mo</span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'onboarding' ? (
        <Panel
          title="Onboarding & Offboarding Progress"
          description="Open any employee profile to add items, toggle steps, or apply default checklists."
        >
          {onboardingRows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No active onboarding checklists yet. Open an employee profile to initialize one.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {onboardingRows.map((emp) => (
                <Link
                  key={emp.membershipId}
                  href={`/hr/${emp.membershipId}?tab=checklists`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background p-4 transition-colors hover:border-primary/40 hover:bg-secondary/30"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                      {emp.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{emp.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {emp.employeeCode} · {emp.designation}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-bold text-primary">{emp.onboardingPct}%</p>
                    <p className="text-[11px] text-muted-foreground">
                      {emp.onboardingCompleted}/{emp.onboardingTotal} steps
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Panel>
      ) : null}

      {tab === 'leaves' ? (
        <Panel
          title="Pending Leave Requests"
          description="Connected directly to the Attendance & Leave module."
        >
          {!summary?.pendingLeaveList.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">All caught up — no pending leave requests.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {summary.pendingLeaveList.map((leave) => (
                <div
                  key={leave.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold-soft text-xs font-semibold text-gold-foreground">
                      {leave.memberInitials}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {leave.memberName}{' '}
                        <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {leave.type}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {leave.startDate} → {leave.endDate} ({leave.days} day{leave.days === 1 ? '' : 's'})
                      </p>
                      <p className="mt-1 text-xs text-foreground/80">{leave.reason}</p>
                    </div>
                  </div>
                  {perms.canApproveLeave ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={leaveActionId === leave.id}
                        onClick={() => handleLeaveDecision(leave.id, 'approved')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={leaveActionId === leave.id}
                        onClick={() => handleLeaveDecision(leave.id, 'declined')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-60"
                      >
                        <XCircle className="size-3.5" aria-hidden="true" />
                        Decline
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Panel>
      ) : null}

      <EmployeeRegisterDialog
        open={registerOpen}
        managers={allManagers}
        isOwner={isOwner}
        onOpenChange={setRegisterOpen}
        onSubmit={handleRegister}
      />
    </div>
  )
}
