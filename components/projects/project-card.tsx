import { ArrowUpRight, CalendarClock } from 'lucide-react'
import Link from 'next/link'
import { MemberAvatar, PriorityBadge } from '@/components/tasks/task-primitives'
import { cn } from '@/lib/utils'
import { getMember } from '@/lib/tasks-data'
import { daysLeft, formatCompactCurrency, formatDate, getClient, isProjectOverdue, type Project } from '@/lib/projects-data'
import { AvatarStack, MetaItem, ProgressBar, ProjectStatusBadge } from './project-primitives'

export function DeadlineHint({ project, todayIso }: { project: Project; todayIso: string }) {
  if (project.status === 'completed') return <span className="text-muted-foreground">Delivered</span>
  const left = daysLeft(project, todayIso)
  const overdue = isProjectOverdue(project, todayIso)
  return (
    <span className={cn(overdue ? 'font-semibold text-destructive' : left <= 10 ? 'font-semibold text-gold-foreground' : 'text-muted-foreground')}>
      {overdue ? `${Math.abs(left)}d overdue` : left === 0 ? 'Due today' : `${left}d left`}
    </span>
  )
}

export function ProjectCard({ project, todayIso, delay = 0 }: { project: Project; todayIso: string; delay?: number }) {
  const client = getClient(project.clientId)
  const manager = getMember(project.managerId)

  return (
    <Link
      href={`/projects/${project.id}`}
      className="reveal group flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-(--shadow-lift) focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-xs font-bold text-gold-foreground">
            {client.initials}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">{project.code}</span>
            <h3 className="truncate text-[15px] font-semibold tracking-tight text-foreground group-hover:text-primary">{project.name}</h3>
            <p className="truncate text-xs text-muted-foreground">{client.name}</p>
          </div>
        </div>
        <ArrowUpRight
          className="size-4 shrink-0 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary group-hover:opacity-100"
          aria-hidden="true"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ProjectStatusBadge status={project.status} />
        <PriorityBadge priority={project.priority} />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-muted-foreground">Progress</span>
          <span className="font-mono font-semibold text-foreground tabular-nums">{project.progress}%</span>
        </div>
        <ProgressBar value={project.progress} status={project.status} label={`${project.name} progress`} />
      </div>

      <dl className="grid grid-cols-3 gap-3 border-t border-border pt-4">
        <MetaItem label="Start">{formatDate(project.startDate, false)}</MetaItem>
        <MetaItem label="Deadline">{formatDate(project.deadline, false)}</MetaItem>
        <MetaItem label="Budget">{formatCompactCurrency(project.budget)}</MetaItem>
      </dl>

      <div className="mt-auto flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <MemberAvatar memberId={manager.id} size="sm" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-xs font-semibold text-foreground">{manager.name}</span>
            <span className="text-[11px] text-muted-foreground">Project manager</span>
          </span>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <AvatarStack memberIds={project.teamIds} max={3} />
          <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
            <CalendarClock className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <DeadlineHint project={project} todayIso={todayIso} />
          </span>
        </div>
      </div>
    </Link>
  )
}
