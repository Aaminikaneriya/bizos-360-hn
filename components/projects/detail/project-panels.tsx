'use client'

import { Building2, Check, Mail, MapPin, Phone, Plus } from 'lucide-react'
import { useState } from 'react'
import { Panel } from '@/components/dashboard/panel'
import {
  formatProjectCurrency,
  formatProjectDate,
  type ApiProject,
  type ProjectActivityItem,
  type ProjectClientSummary,
  type TeamMemberSummary,
} from '@/lib/project-types'
import { cn } from '@/lib/utils'
import { ProjectMemberAvatar } from '../project-primitives'

export function ClientPanel({ project, client }: { project: ApiProject; client: ProjectClientSummary | null }) {
  if (!client) {
    return (
      <Panel id="client" title="Client" description="Workspace scope" delay={120}>
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          <Building2 className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>{project.clientName || 'Internal project (no external client linked)'}</span>
        </div>
      </Panel>
    )
  }

  return (
    <Panel
      id="client"
      title="Client"
      description={`${client.industry || 'Client'} · Client since ${formatProjectDate(client.since)}`}
      delay={120}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-gold-soft text-sm font-bold text-gold-foreground">
            {project.clientInitials}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold text-foreground">{client.name}</span>
            <span className="truncate text-xs text-muted-foreground">{client.contact}</span>
          </div>
        </div>
        <ul className="flex flex-col gap-2.5 border-t border-border pt-4 text-sm">
          <li className="flex items-center gap-2.5">
            <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <a href={`mailto:${client.email}`} className="truncate font-medium text-primary hover:underline">
              {client.email}
            </a>
          </li>
          <li className="flex items-center gap-2.5 text-foreground">
            <Phone className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            {client.phone ? (
              <a href={`tel:${client.phone.replace(/[^\d+]/g, '')}`} className="tabular-nums hover:text-primary">
                {client.phone}
              </a>
            ) : (
              '—'
            )}
          </li>
          <li className="flex items-center gap-2.5 text-foreground">
            <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            {client.address || '—'}
          </li>
        </ul>
      </div>
    </Panel>
  )
}

export function TeamPanel({ project, team }: { project: ApiProject; team: TeamMemberSummary[] }) {
  return (
    <Panel id="team" title="Team" description={`${team.length} ${team.length === 1 ? 'member' : 'members'} assigned`} delay={200}>
      {team.length === 0 ? (
        <p className="text-sm text-muted-foreground">No team members assigned yet.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {team.map((member) => {
            const isManager = member.id === project.managerId
            return (
              <li key={member.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted">
                <ProjectMemberAvatar name={member.name} initials={member.initials} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold text-foreground">{member.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{member.role}</span>
                </span>
                {isManager ? (
                  <span className="rounded-md bg-gold-soft px-2 py-0.5 text-[11px] font-semibold text-gold-foreground">Manager</span>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

export function MilestonesPanel({
  project,
  canEdit,
  onToggleMilestone,
  onAddMilestone,
}: {
  project: ApiProject
  canEdit: boolean
  onToggleMilestone: (milestoneId: string) => Promise<void>
  onAddMilestone: (title: string, date: string) => Promise<void>
}) {
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(project.deadline)
  const [saving, setSaving] = useState(false)

  const done = project.milestones.filter((m) => m.state === 'done').length

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (title.trim().length < 2 || !date) return
    setSaving(true)
    try {
      await onAddMilestone(title.trim(), date)
      setTitle('')
      setAdding(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel
      id="milestones"
      title="Timeline & milestones"
      description={`${done} of ${project.milestones.length} milestones complete`}
      delay={160}
      action={
        canEdit ? (
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-primary hover:bg-secondary"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add
          </button>
        ) : null
      }
    >
      {adding && canEdit ? (
        <form onSubmit={handleAdd} className="mb-5 flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3 sm:flex-row">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Milestone name…"
            className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-xs text-foreground focus:outline-none"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {saving ? 'Adding…' : 'Save'}
          </button>
        </form>
      ) : null}

      <ol className="flex flex-col">
        {project.milestones.map((m, i) => {
          const last = i === project.milestones.length - 1
          return (
            <li key={m.id} className="flex gap-4">
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => void onToggleMilestone(m.id)}
                  aria-label={`Toggle milestone ${m.title}`}
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:cursor-default',
                    m.state === 'done' && 'border-primary bg-primary text-primary-foreground',
                    m.state === 'current' && 'border-gold bg-card',
                    m.state === 'upcoming' && 'border-border bg-card',
                  )}
                >
                  {m.state === 'done' ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : null}
                  {m.state === 'current' ? <span className="size-2 rounded-full bg-gold" aria-hidden="true" /> : null}
                </button>
                {!last ? <span className={cn('w-0.5 flex-1', m.state === 'done' ? 'bg-primary/40' : 'bg-border')} aria-hidden="true" /> : null}
              </div>
              <div className={cn('flex flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1', !last && 'pb-6')}>
                <div className="flex flex-col">
                  <span className={cn('text-sm font-semibold', m.state === 'upcoming' ? 'text-muted-foreground' : 'text-foreground')}>
                    {m.title}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {m.state === 'done' ? 'Completed' : m.state === 'current' ? 'In progress' : 'Upcoming'}
                  </span>
                </div>
                <time dateTime={m.date} className="font-mono text-xs text-muted-foreground tabular-nums">
                  {formatProjectDate(m.date)}
                </time>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

export function BudgetPanel({ project }: { project: ApiProject }) {
  const pct = project.budget ? Math.round((project.spent / project.budget) * 100) : 0
  const over = project.spent > project.budget
  const remaining = project.budget - project.spent

  return (
    <Panel id="budget" title="Budget" description={over ? 'Spend has exceeded the agreed budget' : `${pct}% of budget used`} delay={240}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{formatProjectCurrency(project.spent)}</span>
            <span className="text-xs text-muted-foreground tabular-nums">of {formatProjectCurrency(project.budget)}</span>
          </div>
          <div
            role="progressbar"
            aria-label="Budget used"
            aria-valuenow={Math.min(pct, 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <div className={cn('h-full rounded-full', over ? 'bg-destructive' : pct >= 85 ? 'bg-gold' : 'bg-primary')} style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <p className={cn('text-xs font-semibold tabular-nums', over ? 'text-destructive' : 'text-primary')}>
            {over ? `${formatProjectCurrency(Math.abs(remaining))} over budget` : `${formatProjectCurrency(remaining)} remaining`}
          </p>
        </div>

        {project.budgetLines.length ? (
          <ul className="flex flex-col gap-3 border-t border-border pt-4">
            {project.budgetLines.map((line) => {
              const share = project.spent ? Math.round((line.amount / project.spent) * 100) : 0
              return (
                <li key={line.label} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{line.label}</span>
                    <span className="font-mono text-muted-foreground tabular-nums">{formatProjectCurrency(line.amount)}</span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div className="h-full rounded-full bg-primary/60" style={{ width: `${share}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="border-t border-border pt-4 text-sm text-muted-foreground">No spend recorded yet.</p>
        )}
      </div>
    </Panel>
  )
}

export function ActivityPanel({ activity }: { activity: ProjectActivityItem[] }) {
  return (
    <Panel id="activity" title="Activity" description="Recent updates from the project team" delay={280}>
      {activity.length === 0 ? (
        <p className="text-sm text-muted-foreground">No project activity recorded yet.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {activity.map((a) => (
            <li key={a.id} className="flex items-start gap-3">
              <ProjectMemberAvatar name={a.actorName} initials={a.actorInitials} size="sm" />
              <p className="flex-1 text-sm leading-relaxed text-muted-foreground">
                <span className="font-semibold text-foreground">{a.actorName}</span> {a.action}{' '}
                {a.target ? <span className="font-medium text-foreground">{a.target}</span> : null}
              </p>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{formatProjectDate(a.createdAt)}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}
