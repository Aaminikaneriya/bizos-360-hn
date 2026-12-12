import { Check, Mail, MapPin, Phone } from 'lucide-react'
import { Panel } from '@/components/dashboard/panel'
import { MemberAvatar } from '@/components/tasks/task-primitives'
import { cn } from '@/lib/utils'
import { getMember } from '@/lib/tasks-data'
import { formatCurrency, formatDate, getClient, type Project } from '@/lib/projects-data'

export function ClientPanel({ project }: { project: Project }) {
  const client = getClient(project.clientId)
  return (
    <Panel id="client" title="Client" description={`${client.industry} · Client since ${formatDate(client.since)}`} delay={120}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-gold-soft text-sm font-bold text-gold-foreground">
            {client.initials}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold text-foreground">{client.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {client.contact} · {client.contactRole}
            </span>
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
            <a href={`tel:${client.phone.replace(/[^\d+]/g, '')}`} className="tabular-nums hover:text-primary">
              {client.phone}
            </a>
          </li>
          <li className="flex items-center gap-2.5 text-foreground">
            <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            {client.location}
          </li>
        </ul>
      </div>
    </Panel>
  )
}

export function TeamPanel({ project }: { project: Project }) {
  return (
    <Panel id="team" title="Team" description={`${project.teamIds.length} ${project.teamIds.length === 1 ? 'member' : 'members'} assigned`} delay={200}>
      <ul className="flex flex-col gap-1">
        {project.teamIds.map((id) => {
          const member = getMember(id)
          const isManager = id === project.managerId
          return (
            <li key={id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted">
              <MemberAvatar memberId={id} />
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
    </Panel>
  )
}

export function MilestonesPanel({ project }: { project: Project }) {
  const done = project.milestones.filter((m) => m.state === 'done').length
  return (
    <Panel id="milestones" title="Timeline & milestones" description={`${done} of ${project.milestones.length} milestones complete`} delay={160}>
      <ol className="flex flex-col">
        {project.milestones.map((m, i) => {
          const last = i === project.milestones.length - 1
          return (
            <li key={m.id} className="flex gap-4">
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                    m.state === 'done' && 'border-primary bg-primary text-primary-foreground',
                    m.state === 'current' && 'border-gold bg-card',
                    m.state === 'upcoming' && 'border-border bg-card',
                  )}
                >
                  {m.state === 'done' ? <Check className="size-3" strokeWidth={3} aria-hidden="true" /> : null}
                  {m.state === 'current' ? <span className="size-2 rounded-full bg-gold" aria-hidden="true" /> : null}
                </span>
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
                  {formatDate(m.date)}
                </time>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

export function BudgetPanel({ project }: { project: Project }) {
  const pct = project.budget ? Math.round((project.spent / project.budget) * 100) : 0
  const over = project.spent > project.budget
  const remaining = project.budget - project.spent

  return (
    <Panel id="budget" title="Budget" description={over ? 'Spend has exceeded the agreed budget' : `${pct}% of budget used`} delay={240}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{formatCurrency(project.spent)}</span>
            <span className="text-xs text-muted-foreground tabular-nums">of {formatCurrency(project.budget)}</span>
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
            {over ? `${formatCurrency(Math.abs(remaining))} over budget` : `${formatCurrency(remaining)} remaining`}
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
                    <span className="font-mono text-muted-foreground tabular-nums">{formatCurrency(line.amount)}</span>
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

export function ActivityPanel({ project }: { project: Project }) {
  return (
    <Panel id="activity" title="Activity" description="Recent updates from the project team" delay={280}>
      <ol className="flex flex-col gap-4">
        {project.activity.map((a) => {
          const member = getMember(a.memberId)
          return (
            <li key={a.id} className="flex items-start gap-3">
              <MemberAvatar memberId={a.memberId} size="sm" />
              <p className="flex-1 text-sm leading-relaxed text-muted-foreground">
                <span className="font-semibold text-foreground">{member.name}</span> {a.action}{' '}
                {a.target ? <span className="font-medium text-foreground">{a.target}</span> : null}
              </p>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{a.time}</span>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
