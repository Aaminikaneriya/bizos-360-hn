'use client'

import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Download,
  Globe,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import {
  leaveStatuses,
  type AttendanceLeaveBalance,
  type AttendanceMode,
  type AttendancePermissions,
  type AttendanceReportRow,
  type AttendanceStatus,
  type DepartmentAttendanceRow,
  type HolidayItem,
  type LeaveStatus,
  type LeaveType,
} from '@/lib/attendance-data'
import { apiFetch } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import { cn } from '@/lib/utils'
import { LeaveRequestDialog, type LeaveDraft } from './leave-request-dialog'
import { ManualCorrectionDialog, type CorrectionPayload } from './manual-correction-dialog'

type RosterEntry = {
  memberId: string
  memberName: string
  memberInitials: string
  department: string
  timezone: string
  localDate: string
  mode: AttendanceMode
  status: AttendanceStatus
  checkIn: string
  checkOut: string
  breakMinutes: number
  onBreak: boolean
  workingMinutes: number
  location: string
}

type ShiftHistoryItem = {
  id: string
  memberId: string
  memberName: string
  memberInitials: string
  department: string
  date: string
  timezone: string
  mode: AttendanceMode
  status: AttendanceStatus
  checkInAt: string
  checkOutAt?: string
  breakMinutes: number
  workingMinutes: number
  location: string
  isManualCorrection: boolean
  correctedByName: string
  correctionNote: string
}

type LeaveRequestItem = {
  id: string
  memberId: string
  memberName: string
  memberInitials: string
  department: string
  type: LeaveType
  startDate: string
  endDate: string
  days: number
  reason: string
  status: LeaveStatus
  overlapNote?: string
  reviewedByName?: string
  reviewNote?: string
  submittedAt: string
}

type MyShift = {
  id: string
  date: string
  timezone: string
  mode: AttendanceMode
  status: AttendanceStatus
  checkInAt: string
  checkOutAt?: string
  breakMinutes: number
  activeBreakStartAt?: string
  workingMinutes: number
  isManualCorrection: boolean
} | null

type AttendanceResponse = {
  todayIso: string
  workspaceTodayIso: string
  timezone: string
  permissions: AttendancePermissions
  summary: {
    totalEmployees: number
    presentToday: number
    lateToday: number
    absentToday: number
    onLeaveToday: number
    pendingLeaves: number
    monthlyAttendancePct: number
  }
  leaveBalances: AttendanceLeaveBalance[]
  myShift: MyShift
  roster: RosterEntry[]
  history: ShiftHistoryItem[]
  leaves: LeaveRequestItem[]
  holidays: HolidayItem[]
}

type CalendarDay = {
  date: string
  isWeekend: boolean
  holidayName: string
  presentCount: number
  lateCount: number
  halfDayCount: number
  absentCount: number
  leaveCount: number
}

type ReportsResponse = {
  month: string
  totalWorkingDays: number
  workingDaysElapsed: number
  calendar: CalendarDay[]
  employeeReport: AttendanceReportRow[]
  departmentReport: DepartmentAttendanceRow[]
}

type TabId = 'overview' | 'leave' | 'calendar' | 'history' | 'reports' | 'holidays'

const leaveStatusStyle: Record<LeaveStatus, string> = {
  pending: 'bg-gold-soft text-gold-foreground',
  approved: 'bg-secondary text-primary',
  declined: 'bg-destructive/10 text-destructive',
  cancelled: 'bg-muted text-muted-foreground',
}

const shiftStatusStyle: Record<AttendanceStatus, string> = {
  Present: 'bg-secondary text-primary',
  Late: 'bg-gold-soft text-gold-foreground',
  'Half-day': 'bg-gold-soft/80 text-gold-foreground',
  Absent: 'bg-destructive/10 text-destructive',
  'On Leave': 'bg-muted text-foreground',
}

function formatMinutes(minutes: number) {
  if (!minutes) return '—'
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hrs}h ${mins}m`
}

function shiftMonth(ym: string, delta: number) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export function AttendanceWorkspace() {
  const { user, membership } = useSession()
  const [data, setData] = useState<AttendanceResponse | null>(null)
  const [report, setReport] = useState<ReportsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [statusFilter, setStatusFilter] = useState<'all' | LeaveStatus>('all')
  const [checkInMode, setCheckInMode] = useState<'In Office' | 'Remote'>('In Office')
  const [busyAction, setBusyAction] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingLeave, setEditingLeave] = useState<LeaveDraft | null>(null)
  const [correctionOpen, setCorrectionOpen] = useState(false)

  // Holiday form
  const [holName, setHolName] = useState('')
  const [holDate, setHolDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [holRegion, setHolRegion] = useState('Global')
  const [holidaysList, setHolidaysList] = useState<HolidayItem[]>([])

  const { message, notify, dismiss } = useToast()

  const loadAttendance = useCallback(async () => {
    try {
      setLoadError('')
      const [attRes, holRes] = await Promise.all([
        apiFetch<AttendanceResponse>('/api/attendance'),
        apiFetch<{ holidays: HolidayItem[] }>('/api/attendance/holidays'),
      ])
      setData(attRes)
      setHolidaysList(holRes.holidays)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load attendance records.')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadReport = useCallback(async (targetMonth: string) => {
    try {
      const res = await apiFetch<ReportsResponse>(`/api/attendance/reports?month=${targetMonth}`)
      setReport(res)
    } catch {
      // ignore background report errors
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      apiFetch<AttendanceResponse>('/api/attendance'),
      apiFetch<{ holidays: HolidayItem[] }>('/api/attendance/holidays'),
    ])
      .then(([attRes, holRes]) => {
        if (!active) return
        setData(attRes)
        setHolidaysList(holRes.holidays)
        setLoadError('')
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err instanceof Error ? err.message : 'Unable to load attendance records.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    apiFetch<ReportsResponse>(`/api/attendance/reports?month=${month}`)
      .then((res) => {
        if (active) setReport(res)
      })
      .catch(() => {
        // ignore background report errors
      })
    return () => {
      active = false
    }
  }, [month])

  const perms = data?.permissions ?? {
    canViewAll: false,
    canApproveLeave: false,
    canCorrectAttendance: false,
    canManageHolidays: false,
  }
  const roster = useMemo(() => data?.roster ?? [], [data])
  const requests = useMemo(() => data?.leaves ?? [], [data])
  const history = useMemo(() => data?.history ?? [], [data])
  const balances = useMemo(() => data?.leaveBalances ?? [], [data])

  const visibleRequests = useMemo(
    () => requests.filter((r) => statusFilter === 'all' || r.status === statusFilter),
    [requests, statusFilter],
  )

  const memberOptions = useMemo(() => roster.map((r) => ({ id: r.memberId, name: r.memberName })), [roster])

  async function runShiftAction(kind: 'check_in' | 'check_out' | 'break_start' | 'break_end', msg: string) {
    setBusyAction(true)
    try {
      await apiFetch('/api/attendance', {
        method: 'POST',
        body: JSON.stringify(kind === 'check_in' ? { kind, mode: checkInMode } : { kind }),
      })
      await Promise.all([loadAttendance(), loadReport(month)])
      notify(msg)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setBusyAction(false)
    }
  }

  async function decideRequest(id: string, status: 'approved' | 'declined' | 'cancelled') {
    try {
      await apiFetch(`/api/attendance/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await Promise.all([loadAttendance(), loadReport(month)])
      notify(`Leave request ${status}.`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update leave status.')
    }
  }

  async function handleSaveLeave(draft: LeaveDraft) {
    setBusyAction(true)
    try {
      if (draft.id) {
        await apiFetch(`/api/attendance/${draft.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            leaveType: draft.leaveType,
            startDate: draft.startDate,
            endDate: draft.endDate,
            reason: draft.reason,
          }),
        })
        notify('Leave request updated.')
      } else {
        await apiFetch('/api/attendance', {
          method: 'POST',
          body: JSON.stringify({
            kind: 'leave',
            membershipId: draft.membershipId || undefined,
            leaveType: draft.leaveType,
            startDate: draft.startDate,
            endDate: draft.endDate,
            reason: draft.reason,
          }),
        })
        const targetName = roster.find((m) => m.memberId === draft.membershipId)?.memberName ?? user?.name ?? 'Employee'
        notify(`Leave request submitted for ${targetName}.`)
      }
      await Promise.all([loadAttendance(), loadReport(month)])
    } finally {
      setBusyAction(false)
    }
  }

  async function handleManualCorrection(payload: CorrectionPayload) {
    await apiFetch('/api/attendance/correction', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    await Promise.all([loadAttendance(), loadReport(month)])
    notify('Attendance corrected and logged to audit trail.')
  }

  async function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault()
    if (!holName.trim() || !holDate) return
    try {
      await apiFetch('/api/attendance/holidays', {
        method: 'POST',
        body: JSON.stringify({ name: holName.trim(), date: holDate, region: holRegion.trim() || 'Global', type: 'Public' }),
      })
      setHolName('')
      await Promise.all([loadAttendance(), loadReport(month)])
      notify('Holiday added.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add holiday.')
    }
  }

  async function handleDeleteHoliday(id: string) {
    try {
      await apiFetch(`/api/attendance/holidays/${id}`, { method: 'DELETE' })
      await Promise.all([loadAttendance(), loadReport(month)])
      notify('Holiday removed.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to remove holiday.')
    }
  }

  function exportCsv() {
    const a = document.createElement('a')
    a.href = `/api/attendance/reports?month=${month}&format=csv`
    a.download = `attendance-report-${month}.csv`
    a.click()
  }

  const myShift = data?.myShift

  return (
    <>
      <section className="reveal flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2">
          <p className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">
            <span>Availability &amp; PTO</span>
            {data?.timezone ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold tracking-normal normal-case text-muted-foreground">
                <Globe className="size-3" aria-hidden="true" />
                {data.timezone}
              </span>
            ) : null}
          </p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Attendance &amp; Leave
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Track daily check-ins, breaks, working hours, leave balances, calendar status, and HR reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!myShift ? (
            <>
              <button
                type="button"
                onClick={() => setCheckInMode((m) => (m === 'In Office' ? 'Remote' : 'In Office'))}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-(--shadow-card) hover:bg-muted"
              >
                <Clock className="size-4 text-primary" aria-hidden="true" />
                {checkInMode}
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => runShiftAction('check_in', `Checked in (${checkInMode})`)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-primary/30 bg-secondary px-4 text-sm font-semibold text-primary shadow-(--shadow-card) hover:bg-primary hover:text-primary-foreground disabled:opacity-60"
              >
                <LogIn className="size-4" aria-hidden="true" />
                Check in
              </button>
            </>
          ) : !myShift.checkOutAt ? (
            <>
              {!myShift.activeBreakStartAt ? (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => runShiftAction('break_start', 'Break started')}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
                >
                  <Coffee className="size-4 text-gold-foreground" aria-hidden="true" />
                  Start break
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => runShiftAction('break_end', 'Break ended — logged')}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-gold/40 bg-gold-soft px-3.5 text-sm font-semibold text-gold-foreground disabled:opacity-60"
                >
                  <Coffee className="size-4" aria-hidden="true" />
                  End break ({myShift.activeBreakStartAt})
                </button>
              )}
              <button
                type="button"
                disabled={busyAction}
                onClick={() => runShiftAction('check_out', 'Checked out — net working hours calculated')}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-gold/40 bg-gold-soft px-4 text-sm font-semibold text-gold-foreground hover:bg-gold/20 disabled:opacity-60"
              >
                <LogOut className="size-4" aria-hidden="true" />
                Check out (in {myShift.checkInAt})
              </button>
            </>
          ) : (
            <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-xs font-medium text-muted-foreground">
              <Clock className="size-4 text-primary" aria-hidden="true" />
              {myShift.checkInAt}–{myShift.checkOutAt} · {formatMinutes(myShift.workingMinutes)}
              {myShift.breakMinutes > 0 ? ` (${myShift.breakMinutes}m break)` : ''}
            </span>
          )}

          {perms.canCorrectAttendance ? (
            <button
              type="button"
              onClick={() => setCorrectionOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              <Wrench className="size-4 text-muted-foreground" aria-hidden="true" />
              Correct
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setEditingLeave(null)
              setDialogOpen(true)
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) hover:bg-primary/90"
          >
            <CalendarPlus className="size-4" aria-hidden="true" />
            Apply leave
          </button>
        </div>
      </section>

      {loadError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {loadError}
        </div>
      ) : null}

      {/* KPI Cards */}
      <section aria-label="Attendance summary" className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        {[
          { label: 'Present Today', value: String(data?.summary.presentToday ?? 0), hint: `of ${data?.summary.totalEmployees ?? 0} active`, icon: UserCheck, tone: 'bg-secondary text-primary' },
          { label: 'Late Today', value: String(data?.summary.lateToday ?? 0), hint: 'After 09:30 local time', icon: Clock, tone: 'bg-gold-soft text-gold-foreground' },
          { label: 'Absent Today', value: String(data?.summary.absentToday ?? 0), hint: 'Not checked in yet', icon: CalendarOff, tone: 'bg-destructive/10 text-destructive' },
          { label: 'Monthly Attendance', value: `${data?.summary.monthlyAttendancePct ?? 0}%`, hint: 'Elapsed working days', icon: CalendarCheck, tone: 'bg-secondary text-primary' },
          { label: 'Pending Leaves', value: String(data?.summary.pendingLeaves ?? 0), hint: `${data?.summary.onLeaveToday ?? 0} on leave today`, icon: AlertCircle, tone: 'bg-gold-soft text-gold-foreground' },
        ].map((card) => {
          const Icon = card.icon
          return (
            <article key={card.label} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
              <span className={cn('flex size-9 items-center justify-center rounded-xl', card.tone)}>
                <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-xs font-medium text-muted-foreground">{card.label}</h3>
                <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                  {loading ? '—' : card.value}
                </p>
                <p className="text-[11px] text-muted-foreground">{card.hint}</p>
              </div>
            </article>
          )
        })}
      </section>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {(
          [
            { id: 'overview', label: 'Today & Overview' },
            { id: 'leave', label: `Leave Requests (${data?.summary.pendingLeaves ?? 0})` },
            { id: 'calendar', label: 'Monthly Calendar' },
            { id: 'history', label: 'History & Audit' },
            { id: 'reports', label: 'Reports' },
            { id: 'holidays', label: `Holidays (${holidaysList.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={cn(
              'rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm',
              activeTab === t.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {activeTab === 'overview' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) xl:col-span-2">
            <h3 className="text-base font-semibold text-foreground">Today’s Attendance Roster</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Employee-local date status across departments</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2.5">Employee</th>
                    <th className="py-2.5">Status</th>
                    <th className="py-2.5">Mode</th>
                    <th className="py-2.5">In / Out</th>
                    <th className="py-2.5 text-right">Break / Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {roster.map((r) => (
                    <tr key={r.memberId} className="hover:bg-muted/30">
                      <td className="py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-7 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-primary">
                            {r.memberInitials}
                          </span>
                          <div>
                            <p className="font-semibold text-foreground">{r.memberName}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {r.department} · {r.timezone}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5">
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', shiftStatusStyle[r.status])}>
                          {r.onBreak ? 'On Break' : r.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-muted-foreground">{r.mode}</td>
                      <td className="py-2.5 font-mono text-foreground">
                        {r.checkIn}
                        {r.checkOut ? ` → ${r.checkOut}` : ''}
                      </td>
                      <td className="py-2.5 text-right font-mono text-muted-foreground">
                        {r.breakMinutes > 0 ? `${r.breakMinutes}m · ` : ''}
                        {formatMinutes(r.workingMinutes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="flex flex-col gap-5">
            <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
              <h3 className="text-sm font-semibold text-foreground">My Leave Balances</h3>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {balances.map((b) => (
                  <div key={b.type} className="rounded-xl border border-border bg-background p-3">
                    <p className="text-[11px] font-medium text-muted-foreground">{b.type}</p>
                    <p className="mt-0.5 text-lg font-bold tabular-nums text-primary">
                      {b.remaining === null ? '∞' : `${b.remaining}d`}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {b.used}d used{b.pending > 0 ? ` · ${b.pending}d pend.` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
              <div className="flex items-center gap-2">
                <CalendarDays className="size-4 text-gold" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-foreground">Upcoming Holidays</h3>
              </div>
              {holidaysList.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">No upcoming holidays added yet.</p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {holidaysList.slice(0, 5).map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs">
                      <div>
                        <p className="font-semibold text-foreground">{h.name}</p>
                        <p className="text-[11px] text-muted-foreground">{h.region}</p>
                      </div>
                      <span className="rounded-md bg-gold-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-gold-foreground">
                        {h.date}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      ) : null}

      {/* LEAVE REQUESTS */}
      {activeTab === 'leave' ? (
        <section className="rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h3 className="text-sm font-semibold text-foreground">Leave Requests &amp; Conflict Check</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', ...leaveStatuses] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium capitalize',
                    statusFilter === st
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground',
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </header>

          {visibleRequests.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">No leave requests match this filter.</div>
          ) : (
            <ul className="divide-y divide-border">
              {visibleRequests.map((req) => {
                const isSelf = req.memberId === membership?.id
                return (
                  <li key={req.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                        {req.memberInitials}
                      </span>
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">{req.memberName}</span>
                          <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">{req.type}</span>
                          <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize', leaveStatusStyle[req.status])}>
                            {req.status}
                          </span>
                          {req.overlapNote ? (
                            <span className="rounded-md bg-gold-soft px-2 py-0.5 text-[11px] font-medium text-gold-foreground">
                              {req.overlapNote}
                            </span>
                          ) : null}
                        </div>
                        <p className="font-mono text-xs text-muted-foreground tabular-nums">
                          {req.startDate} → {req.endDate} · {req.days}d
                        </p>
                        <p className="text-xs text-muted-foreground">{req.reason}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {req.status === 'pending' && (isSelf || perms.canApproveLeave) ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLeave({
                                id: req.id,
                                membershipId: req.memberId,
                                leaveType: req.type,
                                startDate: req.startDate,
                                endDate: req.endDate,
                                days: req.days,
                                reason: req.reason,
                              })
                              setDialogOpen(true)
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            <Pencil className="size-3" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => decideRequest(req.id, 'cancelled')}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted"
                          >
                            Cancel
                          </button>
                        </>
                      ) : null}
                      {req.status === 'pending' && perms.canApproveLeave ? (
                        <>
                          <button
                            type="button"
                            onClick={() => decideRequest(req.id, 'declined')}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-destructive hover:bg-destructive/10"
                          >
                            <X className="size-3.5" aria-hidden="true" />
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => decideRequest(req.id, 'approved')}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                          >
                            <Check className="size-3.5" aria-hidden="true" />
                            Approve
                          </button>
                        </>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ) : null}

      {/* MONTHLY CALENDAR */}
      {activeTab === 'calendar' ? (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-foreground">Monthly Attendance Calendar</h3>
              <p className="text-xs text-muted-foreground">
                {report?.totalWorkingDays ?? 0} working days · {report?.workingDaysElapsed ?? 0} elapsed
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="rounded-lg border border-border p-1.5 hover:bg-muted"
                aria-label="Previous month"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <span className="min-w-[84px] text-center font-mono text-sm font-semibold">{month}</span>
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className="rounded-lg border border-border p-1.5 hover:bg-muted"
                aria-label="Next month"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
            {(report?.calendar ?? []).map((day) => (
              <div
                key={day.date}
                className={cn(
                  'min-h-[82px] rounded-xl border p-2.5 text-[11px]',
                  day.holidayName
                    ? 'border-gold/40 bg-gold-soft/40'
                    : day.isWeekend
                      ? 'border-border bg-muted/40 opacity-75'
                      : 'border-border bg-background',
                )}
              >
                <div className="flex items-center justify-between font-mono font-semibold text-foreground">
                  <span>{day.date.slice(8)}</span>
                  {day.holidayName ? <span className="text-[10px] text-gold-foreground">★</span> : null}
                </div>
                {day.holidayName ? (
                  <p className="mt-1 truncate font-medium text-gold-foreground">{day.holidayName}</p>
                ) : (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {day.presentCount > 0 ? (
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        P {day.presentCount}
                      </span>
                    ) : null}
                    {day.lateCount > 0 ? (
                      <span className="rounded bg-gold-soft px-1.5 py-0.5 text-[10px] font-semibold text-gold-foreground">
                        L {day.lateCount}
                      </span>
                    ) : null}
                    {day.halfDayCount > 0 ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                        HD {day.halfDayCount}
                      </span>
                    ) : null}
                    {day.leaveCount > 0 ? (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        LV {day.leaveCount}
                      </span>
                    ) : null}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* HISTORY & AUDIT */}
      {activeTab === 'history' ? (
        <section className="rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Employee</th>
                  <th className="px-4 py-3 font-semibold">Date (TZ)</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">In / Out</th>
                  <th className="px-4 py-3 font-semibold">Break</th>
                  <th className="px-4 py-3 text-right font-semibold">Net Hours</th>
                  <th className="px-5 py-3 font-semibold">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/30">
                    <td className="px-5 py-3 font-semibold text-foreground">{item.memberName}</td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {item.date} <span className="text-[10px]">({item.timezone})</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', shiftStatusStyle[item.status])}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground">
                      {item.checkInAt || '—'} → {item.checkOutAt || 'Active'}
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">{item.breakMinutes}m</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-foreground">
                      {formatMinutes(item.workingMinutes)}
                    </td>
                    <td className="px-5 py-3 text-[11px] text-muted-foreground">
                      {item.isManualCorrection ? (
                        <span className="rounded bg-gold-soft px-2 py-0.5 font-medium text-gold-foreground" title={item.correctionNote}>
                          Corrected by {item.correctedByName}
                        </span>
                      ) : (
                        'Self-logged'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* REPORTS */}
      {activeTab === 'reports' ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="rounded-lg border border-border bg-card p-1.5 hover:bg-muted"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <span className="min-w-[84px] text-center font-mono text-sm font-semibold">{month}</span>
              <button
                type="button"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className="rounded-lg border border-border bg-card p-1.5 hover:bg-muted"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
            <h3 className="text-sm font-semibold text-foreground">Department-wise Attendance</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2.5">Department</th>
                    <th className="py-2.5 text-right">Headcount</th>
                    <th className="py-2.5 text-right">Present</th>
                    <th className="py-2.5 text-right">Late</th>
                    <th className="py-2.5 text-right">Absent</th>
                    <th className="py-2.5 text-right">On Leave</th>
                    <th className="py-2.5 text-right">Hours</th>
                    <th className="py-2.5 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(report?.departmentReport ?? []).map((d) => (
                    <tr key={d.department}>
                      <td className="py-2.5 font-semibold text-foreground">{d.department}</td>
                      <td className="py-2.5 text-right font-mono">{d.headcount}</td>
                      <td className="py-2.5 text-right font-mono text-primary">{d.presentToday}</td>
                      <td className="py-2.5 text-right font-mono text-gold-foreground">{d.lateToday}</td>
                      <td className="py-2.5 text-right font-mono text-destructive">{d.absentToday}</td>
                      <td className="py-2.5 text-right font-mono">{d.onLeaveToday}</td>
                      <td className="py-2.5 text-right font-mono">{d.totalHours}h</td>
                      <td className="py-2.5 text-right font-mono font-semibold">{d.monthlyAttendancePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
            <h3 className="text-sm font-semibold text-foreground">Employee-wise Attendance Report</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2.5">Employee</th>
                    <th className="py-2.5">Dept</th>
                    <th className="py-2.5 text-right">Present</th>
                    <th className="py-2.5 text-right">Late</th>
                    <th className="py-2.5 text-right">Half</th>
                    <th className="py-2.5 text-right">Absent</th>
                    <th className="py-2.5 text-right">Leave</th>
                    <th className="py-2.5 text-right">Hours</th>
                    <th className="py-2.5 text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(report?.employeeReport ?? []).map((e) => (
                    <tr key={e.memberId}>
                      <td className="py-2.5 font-semibold text-foreground">{e.memberName}</td>
                      <td className="py-2.5 text-muted-foreground">{e.department}</td>
                      <td className="py-2.5 text-right font-mono text-primary">{e.presentDays}</td>
                      <td className="py-2.5 text-right font-mono text-gold-foreground">{e.lateDays}</td>
                      <td className="py-2.5 text-right font-mono">{e.halfDays}</td>
                      <td className="py-2.5 text-right font-mono text-destructive">{e.absentDays}</td>
                      <td className="py-2.5 text-right font-mono">{e.leaveDays}</td>
                      <td className="py-2.5 text-right font-mono">{e.totalHours}h</td>
                      <td className="py-2.5 text-right font-mono font-semibold">{e.attendancePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}

      {/* HOLIDAYS */}
      {activeTab === 'holidays' ? (
        <div className="flex flex-col gap-5">
          {perms.canManageHolidays ? (
            <form onSubmit={handleAddHoliday} className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-4">
              <input
                value={holName}
                onChange={(e) => setHolName(e.target.value)}
                placeholder="Holiday name (e.g. New Year’s Day)"
                className="h-10 rounded-lg border border-border bg-background px-3 text-sm sm:col-span-2"
                required
              />
              <input
                type="date"
                value={holDate}
                onChange={(e) => setHolDate(e.target.value)}
                className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
                required
              />
              <div className="flex gap-2">
                <input
                  value={holRegion}
                  onChange={(e) => setHolRegion(e.target.value)}
                  placeholder="Region"
                  className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
                <button type="submit" className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
                  <Plus className="size-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </form>
          ) : null}

          <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
            <h3 className="text-sm font-semibold text-foreground">Company Holidays</h3>
            {holidaysList.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No holidays configured for this workspace yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {holidaysList.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-foreground">{h.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {h.region} · {h.type}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-gold-soft px-2.5 py-1 font-mono text-xs font-semibold text-gold-foreground">
                        {h.date}
                      </span>
                      {perms.canManageHolidays ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteHoliday(h.id)}
                          className="rounded-lg border border-border p-1.5 text-destructive hover:bg-destructive/10"
                          aria-label="Delete holiday"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      <LeaveRequestDialog
        key={`${dialogOpen ? 'open' : 'closed'}-${editingLeave?.id ?? 'new'}`}
        open={dialogOpen}
        onOpenChange={(next) => {
          setDialogOpen(next)
          if (!next) setEditingLeave(null)
        }}
        members={memberOptions}
        defaultMemberId={membership?.id || memberOptions[0]?.id}
        editing={editingLeave}
        balances={balances}
        canSelectMember={perms.canApproveLeave}
        submitting={busyAction}
        onSubmit={handleSaveLeave}
      />

      <ManualCorrectionDialog
        key={`${correctionOpen ? 'open' : 'closed'}-${data?.todayIso ?? ''}`}
        open={correctionOpen}
        onOpenChange={setCorrectionOpen}
        members={memberOptions}
        defaultDate={data?.todayIso || new Date().toISOString().slice(0, 10)}
        onSubmit={handleManualCorrection}
      />

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
