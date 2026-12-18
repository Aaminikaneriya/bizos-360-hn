import { ArrowLeft, CalendarRange, Flag, PencilLine, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { PriorityBadge } from '@/components/tasks/task-primitives'
import {
  formatProjectDate,
  isProjectOverdue,
  projectDaysLeft,
  timeElapsedPercent,
  type ApiProject,
} from '@/lib/project-types'
import { daysBetween } from '@/lib/tasks-data'
import { cn } from '@/lib/utils'
import { ProjectStatusBadge } from '../project-primitives'

function ScheduleHealth({ project, todayIso }: { project: ApiProject; todayIso: string }) {
  const elapsed = timeElapsedPercent(project, todayIso)
  const gap = project.progress - elapsed
  const verdict =
    project.status === 'completed'
      ? { label: 'Delivered', tone: 'text-primary' }
      : project.status === 'on_hold'
        ? { label: 'Paused', tone: 'text-gold-foreground' }
        : gap >= 5
          ? { label: `${gap} pts ahead of schedule`, tone: 'text-primary' }
          : gap <= -10
            ? { label: `${Math.abs(gap)} pts behind schedule`, tone: 'text-destructive' }
            : { label: 'On schedule', tone: 'text-primary' }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col">
          <span className="font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">Work complete</span>
          <span className="text-4xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
            {project.progress}
            <span className="text-xl text-muted-foreground">%</span>
          </span>
        </div>
        <span className={cn('text-right text-sm font-semibold', verdict.tone)}>{verdict.label}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <div
          role="progressbar"
          aria-label="Work complete"
          aria-valuenow={project.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="relative h-3 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn('h-full rounded-full transition-[width] duration-700', project.status === 'on_hold' ? 'bg-gold' : 'bg-primary')}
            style={{ width: `${project.progress}%` }}
          />
        </div>
        <div className="relative h-5" aria-hidden="true">
          <span
            className={cn(
              'absolute top-0 flex flex-col',
              elapsed > 60 ? '-translate-x-full items-end' : elapsed < 20 ? 'items-start' : '-translate-x-1/2 items-center',
            )}
            style={{ left: `${Math.min(100, Math.max(0, elapsed))}%` }}
          >
            <span className="h-2 w-px bg-foreground/40" />
            <span className="font-mono text-[10px] whitespace-nowrap text-muted-foreground">Today · {elapsed}% of time</span>
          </span>
        </div>
      </div>
    </div>
  )
}

export function ProjectHero({
  project,
  todayIso,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  project: ApiProject
  todayIso: string
  canEdit: boolean
  canDelete: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const left = projectDaysLeft(project, todayIso)
  const overdue = isProjectOverdue(project, todayIso)
  const duration = Math.max(1, daysBetween(project.startDate, project.deadline))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/projects"
          className="reveal inline-flex items-center gap-1.5 self-start rounded-md px-1.5 py-1 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All projects
        </Link>

        <div className="flex items-center gap-2">
          {canEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-(--shadow-card) transition-colors hover:border-primary/30 hover:bg-secondary/50"
            >
              <PencilLine className="size-3.5 text-primary" aria-hidden="true" />
              Edit project
            </button>
          ) : null}
          {canDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-card px-3 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Delete
            </button>
          ) : null}
        </div>
      </div>

      <section
        aria-labelledby="project-title"
        className="reveal grid grid-cols-1 gap-6 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) md:p-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-10"
        style={{ animationDelay: '60ms' }}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase">{project.code}</span>
            <ProjectStatusBadge status={project.status} />
            <PriorityBadge priority={project.priority} />
          </div>
          <div className="flex flex-col gap-1.5">
            <h2 id="project-title" className="text-2xl font-semibold tracking-tight text-balance text-foreground md:text-[28px]">
              {project.name}
            </h2>
            <p className="text-sm font-medium text-primary">{project.clientName}</p>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground">{project.description}</p>
          <dl className="mt-auto flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-4">
            <div className="flex items-center gap-2.5">
              <CalendarRange className="size-4 text-gold" aria-hidden="true" />
              <div className="flex flex-col">
                <dt className="text-[11px] text-muted-foreground">Timeline</dt>
                <dd className="text-[13px] font-semibold text-foreground tabular-nums">
                  {formatProjectDate(project.startDate)} – {formatProjectDate(project.deadline)}
                </dd>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Flag className="size-4 text-gold" aria-hidden="true" />
              <div className="flex flex-col">
                <dt className="text-[11px] text-muted-foreground">{project.status === 'completed' ? 'Duration' : 'Remaining'}</dt>
                <dd
                  className={cn(
                    'text-[13px] font-semibold tabular-nums',
                    overdue ? 'text-destructive' : 'text-foreground',
                  )}
                >
                  {project.status === 'completed'
                    ? `${duration} days`
                    : overdue
                      ? `${Math.abs(left)} days overdue`
                      : `${left} of ${duration} days`}
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <div className="flex flex-col justify-center rounded-xl bg-background p-5">
          <ScheduleHealth project={project} todayIso={todayIso} />
        </div>
      </section>
    </div>
  )
}
