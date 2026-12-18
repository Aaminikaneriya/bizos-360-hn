'use client'

import { CalendarOff, Globe2, LayoutGrid, List, Search, UserCheck, UserPlus, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import { departments, memberStatuses, type MemberStatus } from '@/lib/team-data'
import { cn } from '@/lib/utils'
import { MemberDetailSheet } from './member-detail-sheet'
import { MemberFormDialog, type ApiTeamMember, type TeamMemberDraft } from './member-form-dialog'

const statusStyles: Record<string, string> = {
  Active: 'bg-secondary text-primary',
  Remote: 'bg-muted text-foreground',
  'On Leave': 'bg-gold-soft text-gold-foreground',
  Invited: 'bg-gold-soft text-gold-foreground',
}

export function TeamWorkspace() {
  const session = useSession()
  const [team, setTeam] = useState<ApiTeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ApiTeamMember | null>(null)
  const { message, notify, dismiss } = useToast()

  const isAdmin = ['Owner', 'Admin'].includes(session.membership?.role || '')
  const canEdit = ['Owner', 'Admin', 'Manager'].includes(session.membership?.role || '')

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    setLoading(true)
    apiFetch<{ members: ApiTeamMember[] }>('/api/team')
      .then((res) => setTeam(res.members))
      .catch(() => null)
      .finally(() => setLoading(false))
  }, [session.loading, session.authenticated, session.workspace?.id])

  const stats = useMemo(() => {
    const activeCount = team.filter((m) => m.status === 'Active').length
    const remoteCount = team.filter((m) => m.status === 'Remote').length
    const leaveCount = team.filter((m) => m.status === 'On Leave').length
    const totalCap = team.reduce((s, m) => s + m.capacityHours, 0)
    const totalAlloc = team.reduce((s, m) => s + m.allocatedHours, 0)
    const avgUtil = totalCap ? Math.round((totalAlloc / totalCap) * 100) : 0
    return { activeCount, remoteCount, leaveCount, avgUtil }
  }, [team])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return team.filter((m) => {
      if (departmentFilter !== 'all' && m.department !== departmentFilter) return false
      if (statusFilter !== 'all' && m.status !== statusFilter) return false
      if (!q) return true
      return [m.name, m.role, m.department, m.location, m.workspaceRole, ...m.skills].some((f) => f.toLowerCase().includes(q))
    })
  }, [team, query, departmentFilter, statusFilter])

  const selectedMember = team.find((m) => m.id === selectedId) ?? null

  async function handleSave(draft: TeamMemberDraft) {
    if (editing) {
      const payload = {
        name: draft.name,
        jobTitle: draft.jobTitle,
        department: draft.department,
        phone: draft.phone,
        location: draft.location,
        timezone: draft.timezone,
        status: draft.status,
        capacityHours: draft.capacityHours,
        allocatedHours: draft.allocatedHours,
        billableRate: draft.billableRate,
        skills: draft.skills,
        ...(isAdmin && editing.workspaceRole !== 'Owner' ? { role: draft.role } : {}),
      }
      const res = await apiFetch<{ member: ApiTeamMember }>(`/api/team/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      setTeam((prev) => prev.map((m) => (m.id === editing.id ? res.member : m)))
      notify(`${res.member.name} updated`)
    } else {
      const res = await apiFetch<{ member: ApiTeamMember }>('/api/team', {
        method: 'POST',
        body: JSON.stringify(draft),
      })
      setTeam((prev) => [...prev, res.member])
      notify(`Added ${res.member.name} to workspace`)
    }
    setEditing(null)
  }

  async function handleStatusChange(id: string, status: MemberStatus) {
    try {
      const res = await apiFetch<{ member: ApiTeamMember }>(`/api/team/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setTeam((prev) => prev.map((m) => (m.id === id ? res.member : m)))
      notify(`Availability updated to ${status}`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update status')
    }
  }

  async function handleRemove(id: string) {
    try {
      await apiFetch(`/api/team/${id}`, { method: 'DELETE' })
      setTeam((prev) => prev.filter((m) => m.id !== id))
      setSelectedId(null)
      notify('Member removed from workspace')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to remove member')
    }
  }

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">People &amp; Capacity</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">Team</h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Manage workspace members, RBAC roles, regional timezones and billable utilization.
          </p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
            className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90 md:self-auto"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            Invite member
          </button>
        ) : null}
      </section>

      <section aria-label="Team metrics" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Total members', value: String(team.length), hint: `${departments.length} departments`, icon: Users, tone: 'bg-secondary text-primary' },
          { label: 'In office / Active', value: String(stats.activeCount), hint: 'Core operating hours', icon: UserCheck, tone: 'bg-secondary text-primary' },
          { label: 'Avg utilization', value: `${stats.avgUtil}%`, hint: 'Across weekly capacity', icon: Globe2, tone: 'bg-secondary text-primary' },
          {
            label: 'Remote & On Leave',
            value: `${stats.remoteCount + stats.leaveCount}`,
            hint: `${stats.remoteCount} remote · ${stats.leaveCount} on leave`,
            icon: CalendarOff,
            tone: 'bg-gold-soft text-gold-foreground',
          },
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

      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <label htmlFor="team-search" className="sr-only">
              Search team members
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id="team-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, role, location or skill…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-9 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <Select value={departmentFilter} onValueChange={(v) => v && setDepartmentFilter(v)}>
              <SelectTrigger aria-label="Filter by department" className="h-10! w-full bg-card sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={(v) => v && setStatusFilter(v)}>
              <SelectTrigger aria-label="Filter by availability" className="h-10! w-full bg-card sm:w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {[...memberStatuses, 'Invited'].map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div role="group" aria-label="Team layout" className="col-span-2 flex items-center gap-1 self-start rounded-lg bg-muted p-1 sm:col-span-1">
              <button
                type="button"
                aria-pressed={view === 'grid'}
                onClick={() => setView('grid')}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium',
                  view === 'grid' ? 'bg-card text-primary shadow-(--shadow-card)' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <LayoutGrid className="size-4" aria-hidden="true" />
                Grid
              </button>
              <button
                type="button"
                aria-pressed={view === 'list'}
                onClick={() => setView('list')}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium',
                  view === 'list' ? 'bg-card text-primary shadow-(--shadow-card)' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <List className="size-4" aria-hidden="true" />
                List
              </button>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="h-56 animate-pulse rounded-2xl border border-border bg-card" />
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <Users className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">No team members match your filters</p>
        </div>
      ) : view === 'grid' ? (
        <section aria-label="Team directory" className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {visible.map((m) => {
            const util = Math.round((m.allocatedHours / Math.max(1, m.capacityHours)) * 100)
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedId(m.id)}
                className="reveal group flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 text-left shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-(--shadow-lift)"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-primary ring-1 ring-primary/15">
                      {m.initials}
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <h3 className="truncate text-[15px] font-semibold text-foreground group-hover:text-primary">{m.name}</h3>
                      <p className="truncate text-xs text-muted-foreground">{m.role}</p>
                    </div>
                  </div>
                  <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold', statusStyles[m.status] || statusStyles.Active)}>
                    {m.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground">{m.department}</span>
                  <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                    {m.workspaceRole}
                  </span>
                  <span>·</span>
                  <span>{m.location}</span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Weekly capacity</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      {m.allocatedHours}h / {m.capacityHours}h ({util}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className={cn('h-full rounded-full', util >= 95 ? 'bg-gold' : 'bg-primary')} style={{ width: `${Math.min(100, util)}%` }} />
                  </div>
                </div>
              </button>
            )
          })}
        </section>
      ) : (
        <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  <th className="py-3 pr-4 pl-5">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Utilization</th>
                  <th className="py-3 pr-5 text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((m) => {
                  const util = Math.round((m.allocatedHours / Math.max(1, m.capacityHours)) * 100)
                  return (
                    <tr key={m.id} onClick={() => setSelectedId(m.id)} className="cursor-pointer transition-colors hover:bg-secondary/40">
                      <td className="py-3.5 pr-4 pl-5">
                        <div className="flex items-center gap-3">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                            {m.initials}
                          </span>
                          <div>
                            <p className="font-semibold text-foreground">{m.name}</p>
                            <p className="text-xs text-muted-foreground">{m.role}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-primary">{m.workspaceRole}</td>
                      <td className="px-4 py-3.5 text-foreground">{m.department}</td>
                      <td className="px-4 py-3.5">
                        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', statusStyles[m.status] || statusStyles.Active)}>
                          {m.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-foreground tabular-nums">
                        {util}% ({m.allocatedHours}/{m.capacityHours}h)
                      </td>
                      <td className="py-3.5 pr-5 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                        ${m.billableRate}/h
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <MemberFormDialog open={formOpen} onOpenChange={setFormOpen} editing={editing} onSubmit={handleSave} />
      <MemberDetailSheet
        member={selectedMember}
        canEdit={canEdit}
        canDelete={isAdmin}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onEdit={(m) => {
          setSelectedId(null)
          setEditing(m)
          setFormOpen(true)
        }}
        onStatusChange={handleStatusChange}
        onRemove={handleRemove}
      />
      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
