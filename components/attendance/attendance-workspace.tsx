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
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { usePersistentState } from '@/lib/use-persistent-state'
import {
  initialAttendanceRoster,
  initialLeaveRequests,
  leaveStatuses,
  upcomingHolidays,
  type AttendanceEntry,
  type AttendanceMode,
  type LeaveRequest,
  type LeaveStatus,
} from '@/lib/attendance-data'
import { initialTeam } from '@/lib/team-data'
import { cn } from '@/lib/utils'
import { LeaveRequestDialog, type LeaveDraft } from './leave-request-dialog'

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

function getTeamMember(id: string) {
  return initialTeam.find((m) => m.id === id) ?? initialTeam[0]
}

export function AttendanceWorkspace() {
  const [requests, setRequests] = usePersistentState<LeaveRequest[]>('bizos_leave_v1', initialLeaveRequests)
  const [roster, setRoster] = usePersistentState<AttendanceEntry[]>('bizos_roster_v1', initialAttendanceRoster)
  const [statusFilter, setStatusFilter] = useState<'all' | LeaveStatus>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const { message, notify, dismiss } = useToast()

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

  function decideRequest(id: string, status: 'approved' | 'declined') {
    const req = requests.find((r) => r.id === id)
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
    if (req) {
      const m = getTeamMember(req.memberId)
      notify(`${m.name}’s ${req.type.toLowerCase()} leave ${status}`)
    }
  }

  function handleNewLeave(draft: LeaveDraft) {
    const created: LeaveRequest = {
      ...draft,
      id: `lr-${Date.now()}`,
      status: 'pending',
      submittedAt: '2026-12-12',
    }
    setRequests((prev) => [created, ...prev])
    notify(`Leave request submitted for ${getTeamMember(draft.memberId).name}`)
  }

  function cycleMyMode() {
    const order: AttendanceMode[] = ['In Office', 'Remote', 'On Leave']
    setRoster((prev) =>
      prev.map((entry) => {
        if (entry.memberId !== 'ao') return entry
        const nextMode = order[(order.indexOf(entry.mode) + 1) % order.length]
        notify(`Your daily status set to ${nextMode}`)
        return { ...entry, mode: nextMode }
      }),
    )
  }

  const myRoster = roster.find((r) => r.memberId === 'ao')

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Availability & PTO</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Attendance &amp; Leave
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Monitor daily attendance, approve time-off requests and prevent year-end delivery coverage gaps.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={cycleMyMode}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-(--shadow-card) transition-colors hover:border-primary/30 hover:bg-secondary/50"
          >
            <Clock className="size-4 text-primary" aria-hidden="true" />
            Status: {myRoster?.mode ?? 'In Office'}
          </button>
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

      <section aria-label="Attendance summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'In Office Today', value: String(summary.inOffice), hint: 'Across 4 studio hubs', icon: CalendarCheck, tone: 'bg-secondary text-primary' },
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
                <p className="text-[26px] leading-tight font-semibold tracking-tight text-foreground tabular-nums">{card.value}</p>
                <p className="text-xs text-muted-foreground">{card.hint}</p>
              </div>
            </article>
          )
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="reveal flex flex-col rounded-2xl border border-border bg-card shadow-(--shadow-card) xl:col-span-2" style={{ animationDelay: '220ms' }}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h3 className="text-[15px] font-semibold text-foreground">Leave Requests</h3>
              <p className="text-xs text-muted-foreground">Approve or decline upcoming time-off requests</p>
            </div>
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
          </header>

          <ul className="divide-y divide-border">
            {visibleRequests.map((req) => {
              const member = getTeamMember(req.memberId)
              return (
                <li key={req.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                      {member.initials}
                    </span>
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{member.name}</span>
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

                  {req.status === 'pending' ? (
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
              )
            })}
          </ul>
        </section>

        <div className="flex flex-col gap-6">
          <section className="reveal flex flex-col rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)" style={{ animationDelay: '260ms' }}>
            <h3 className="text-[15px] font-semibold text-foreground">Today’s Check-In</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Live team presence across global hubs</p>
            <ul className="mt-4 flex flex-col divide-y divide-border">
              {roster.map((entry) => {
                const member = getTeamMember(entry.memberId)
                return (
                  <li key={entry.memberId} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-foreground">
                        {member.initials}
                      </span>
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold text-foreground">{member.name}</span>
                        <span className="truncate text-[11px] text-muted-foreground">{entry.location}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', modeStyle[entry.mode])}>
                        {entry.mode}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">{entry.checkIn}</span>
                    </div>
                  </li>
                )
              })}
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

      <LeaveRequestDialog open={dialogOpen} onOpenChange={setDialogOpen} onSubmit={handleNewLeave} />
      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
