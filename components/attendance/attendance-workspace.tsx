'use client'

import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  Check,
  Clock,
  Laptop,
  LogIn,
  LogOut,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import {
  leaveStatuses,
  upcomingHolidays,
  type AttendanceMode,
  type LeaveStatus,
  type LeaveType,
} from '@/lib/attendance-data'
import { apiFetch } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import { cn } from '@/lib/utils'
import { LeaveRequestDialog, type LeaveDraft } from './leave-request-dialog'

type RosterEntry = {
  memberId: string
  memberName: string
  memberInitials: string
  mode: AttendanceMode
  checkIn: string
  checkOut: string
  workingMinutes: number
  location: string
}

type ShiftHistoryItem = {
  id: string
  memberId: string
  memberName: string
  memberInitials: string
  date: string
  mode: AttendanceMode
  checkInAt: string
  checkOutAt?: string
  workingMinutes: number
  location: string
}

type MonthlySummaryItem = {
  memberId: string
  memberName: string
  daysLogged: number
  totalHours: number
}

type LeaveRequestItem = {
  id: string
  memberId: string
  memberName: string
  memberInitials: string
  type: LeaveType
  startDate: string
  endDate: string
  days: number
  reason: string
  status: LeaveStatus
  overlapNote?: string
  submittedAt: string
}

type MyShift = {
  id: string
  mode: AttendanceMode
  checkInAt: string
  checkOutAt?: string
  workingMinutes: number
} | null

type AttendanceResponse = {
  todayIso: string
  myShift: MyShift
  roster: RosterEntry[]
  history: ShiftHistoryItem[]
  monthlySummary: MonthlySummaryItem[]
  leaves: LeaveRequestItem[]
}

const leaveStatusStyle: Record<LeaveStatus, string> = {
  pending: 'bg-gold-soft text-gold-foreground',
  approved: 'bg-secondary text-primary',
  declined: 'bg-destructive/10 text-destructive',
}

const modeStyle: Record<AttendanceMode, string> = {
  'In Office': 'bg-secondary text-primary',
  Remote: 'bg-muted text-foreground',
  'On Leave': 'bg-gold-soft text-gold-foreground',
}

function formatMinutes(minutes: number) {
  if (!minutes) return '—'
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hrs}h ${mins}m`
}

export function AttendanceWorkspace() {
  const { user, workspace } = useSession()
  const [data, setData] = useState<AttendanceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | LeaveStatus>('all')
  const [activeTab, setActiveTab] = useState<'leave' | 'history' | 'monthly'>('leave')
  const [checkInMode, setCheckInMode] = useState<'In Office' | 'Remote'>('In Office')
  const [busyAction, setBusyAction] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const { message, notify, dismiss } = useToast()

  const canApprove = Boolean(workspace && ['Owner', 'Admin', 'Manager'].includes(workspace.role))

  const loadAttendance = useCallback(async () => {
    try {
      setLoadError('')
      const res = await apiFetch<AttendanceResponse>('/api/attendance')
      setData(res)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load attendance records.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAttendance()
  }, [loadAttendance])

  const roster = useMemo(() => data?.roster ?? [], [data])
  const requests = useMemo(() => data?.leaves ?? [], [data])
  const history = useMemo(() => data?.history ?? [], [data])
  const monthlySummary = useMemo(() => data?.monthlySummary ?? [], [data])

  const summary = useMemo(() => {
    const inOffice = roster.filter((r) => r.mode === 'In Office').length
    const remote = roster.filter((r) => r.mode === 'Remote').length
    const onLeave = roster.filter((r) => r.mode === 'On Leave').length
    const pending = requests.filter((r) => r.status === 'pending').length
    return { inOffice, remote, onLeave, pending }
  }, [roster, requests])

  const visibleRequests = useMemo(() => {
    return requests.filter((r) => statusFilter === 'all' || r.status === statusFilter)
  }, [requests, statusFilter])

  const memberOptions = useMemo(
    () => roster.map((r) => ({ id: r.memberId, name: r.memberName })),
    [roster],
  )

  async function handleCheckIn() {
    setBusyAction(true)
    try {
      await apiFetch('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({ kind: 'check_in', mode: checkInMode }),
      })
      await loadAttendance()
      notify(`Checked in (${checkInMode})`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to check in')
    } finally {
      setBusyAction(false)
    }
  }

  async function handleCheckOut() {
    setBusyAction(true)
    try {
      await apiFetch('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({ kind: 'check_out' }),
      })
      await loadAttendance()
      notify('Checked out — working hours logged')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to check out')
    } finally {
      setBusyAction(false)
    }
  }

  async function decideRequest(id: string, status: 'approved' | 'declined') {
    try {
      const req = requests.find((r) => r.id === id)
      await apiFetch(`/api/attendance/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await loadAttendance()
      if (req) {
        notify(`${req.memberName}’s ${req.type.toLowerCase()} leave ${status}`)
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update leave status')
    }
  }

  async function handleNewLeave(draft: LeaveDraft) {
    setBusyAction(true)
    try {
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
      await loadAttendance()
      const memberName = roster.find((m) => m.memberId === draft.membershipId)?.memberName ?? user?.name ?? 'Team member'
      notify(`Leave request submitted for ${memberName}`)
    } finally {
      setBusyAction(false)
    }
  }

  const myShift = data?.myShift

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Availability &amp; PTO</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Attendance &amp; Leave
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Monitor daily attendance, log check-in/out hours, approve time-off requests and track monthly totals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!myShift ? (
            <>
              <button
                type="button"
                onClick={() => setCheckInMode((m) => (m === 'In Office' ? 'Remote' : 'In Office'))}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-(--shadow-card) transition-colors hover:border-primary/30 hover:bg-secondary/50"
              >
                <Clock className="size-4 text-primary" aria-hidden="true" />
                {checkInMode}
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={handleCheckIn}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-primary/30 bg-secondary px-4 text-sm font-semibold text-primary shadow-(--shadow-card) transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-60"
              >
                <LogIn className="size-4" aria-hidden="true" />
                Check in
              </button>
            </>
          ) : !myShift.checkOutAt ? (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleCheckOut}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-gold/40 bg-gold-soft px-4 text-sm font-semibold text-gold-foreground shadow-(--shadow-card) transition-colors hover:bg-gold/20 disabled:opacity-60"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Check out (in {myShift.checkInAt})
            </button>
          ) : (
            <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-xs font-medium text-muted-foreground">
              <Clock className="size-4 text-primary" aria-hidden="true" />
              Logged {myShift.checkInAt}–{myShift.checkOutAt} ({formatMinutes(myShift.workingMinutes)})
            </span>
          )}

          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90"
          >
            <CalendarPlus className="size-4" aria-hidden="true" />
            Request leave
          </button>
        </div>
      </section>

      {loadError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {loadError}
        </div>
      ) : null}

      <section aria-label="Attendance summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'In Office Today', value: String(summary.inOffice), hint: 'On-site workspace hubs', icon: CalendarCheck, tone: 'bg-secondary text-primary' },
          { label: 'Working Remote', value: String(summary.remote), hint: 'Synced across timezones', icon: Laptop, tone: 'bg-secondary text-primary' },
          { label: 'On Leave', value: String(summary.onLeave), hint: 'Approved PTO today', icon: CalendarOff, tone: 'bg-muted text-foreground' },
          { label: 'Pending Approvals', value: String(summary.pending), hint: 'Awaiting manager sign-off', icon: AlertCircle, tone: 'bg-gold-soft text-gold-foreground' },
        ].map((card, i) => {
          const Icon = card.icon
          return (
            <article
              key={card.label}
              className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)"
              style={{ animationDelay: `${60 + i * 50}ms` }}
            >
              <span className={cn('flex size-10 items-center justify-center rounded-xl', card.tone)}>
                <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <h3 className="text-sm font-medium text-muted-foreground">{card.label}</h3>
                <p className="text-[26px] leading-tight font-semibold tracking-tight text-foreground tabular-nums">
                  {loading ? '—' : card.value}
                </p>
                <p className="text-xs text-muted-foreground">{card.hint}</p>
              </div>
            </article>
          )
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="reveal flex flex-col rounded-2xl border border-border bg-card shadow-(--shadow-card) xl:col-span-2" style={{ animationDelay: '220ms' }}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'leave', label: 'Leave Requests' },
                { id: 'history', label: 'Attendance History' },
                { id: 'monthly', label: 'Monthly Summary' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as 'leave' | 'history' | 'monthly')}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                    activeTab === t.id
                      ? 'bg-secondary text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'leave' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', ...leaveStatuses] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={statusFilter === st}
                    onClick={() => setStatusFilter(st)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-medium capitalize transition-all',
                      statusFilter === st
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>
            ) : null}
          </header>

          {loading ? (
            <div className="p-8 text-center text-sm text-muted-foreground">Loading attendance records…</div>
          ) : activeTab === 'leave' ? (
            visibleRequests.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">No leave requests match this filter.</div>
            ) : (
              <ul className="divide-y divide-border">
                {visibleRequests.map((req) => (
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
                          {req.startDate} → {req.endDate} · {req.days} {req.days === 1 ? 'day' : 'days'}
                        </p>
                        <p className="text-xs text-muted-foreground">{req.reason}</p>
                      </div>
                    </div>

                    {req.status === 'pending' && canApprove ? (
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => decideRequest(req.id, 'declined')}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => decideRequest(req.id, 'approved')}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                          Approve
                        </button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )
          ) : activeTab === 'history' ? (
            history.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">No check-in shifts recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Member</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Mode</th>
                      <th className="px-4 py-3 font-semibold">Check In</th>
                      <th className="px-4 py-3 font-semibold">Check Out</th>
                      <th className="px-5 py-3 text-right font-semibold">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.map((item) => (
                      <tr key={item.id} className="hover:bg-muted/30">
                        <td className="px-5 py-3 font-semibold text-foreground">{item.memberName}</td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">{item.date}</td>
                        <td className="px-4 py-3">
                          <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', modeStyle[item.mode])}>
                            {item.mode}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-foreground">{item.checkInAt}</td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">{item.checkOutAt || 'Active'}</td>
                        <td className="px-5 py-3 text-right font-mono text-foreground">{formatMinutes(item.workingMinutes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Team Member</th>
                    <th className="px-4 py-3 text-right font-semibold">Days Logged (This Month)</th>
                    <th className="px-5 py-3 text-right font-semibold">Total Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {monthlySummary.map((row) => (
                    <tr key={row.memberId} className="hover:bg-muted/30">
                      <td className="px-5 py-3 font-semibold text-foreground">{row.memberName}</td>
                      <td className="px-4 py-3 text-right font-mono text-muted-foreground tabular-nums">{row.daysLogged}d</td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-foreground tabular-nums">{row.totalHours}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-6">
          <section className="reveal flex flex-col rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)" style={{ animationDelay: '260ms' }}>
            <h3 className="text-[15px] font-semibold text-foreground">Today’s Check-In</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Live team presence across global hubs</p>
            <ul className="mt-4 flex flex-col divide-y divide-border">
              {roster.map((entry) => (
                <li key={entry.memberId} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-foreground">
                      {entry.memberInitials}
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold text-foreground">{entry.memberName}</span>
                      <span className="truncate text-[11px] text-muted-foreground">{entry.location}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', modeStyle[entry.mode])}>
                      {entry.mode}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {entry.checkIn}
                      {entry.checkOut ? ` → ${entry.checkOut}` : ''}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="reveal flex flex-col rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)" style={{ animationDelay: '320ms' }}>
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-gold" aria-hidden="true" />
              <h3 className="text-[15px] font-semibold text-foreground">Upcoming Holidays</h3>
            </div>
            <ul className="mt-4 flex flex-col gap-3">
              {upcomingHolidays.map((h) => (
                <li key={h.date} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{h.name}</p>
                    <p className="text-xs text-muted-foreground">{h.region}</p>
                  </div>
                  <span className="rounded-md bg-gold-soft px-2 py-1 font-mono text-xs font-semibold text-gold-foreground">
                    {h.date}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <LeaveRequestDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        members={memberOptions}
        defaultMemberId={workspace?.membershipId || memberOptions[0]?.id}
        canSelectMember={canApprove}
        submitting={busyAction}
        onSubmit={handleNewLeave}
      />
      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
