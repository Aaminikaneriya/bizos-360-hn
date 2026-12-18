import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { PriorityBadge } from '@/components/tasks/task-primitives'
import { formatCompactProjectCurrency, formatProjectDate, type ApiProject } from '@/lib/project-types'
import { DeadlineHint } from './project-card'
import { ProgressBar, ProjectMemberAvatar, ProjectStatusBadge } from './project-primitives'

const columns = 'lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_16px]'

export function ProjectListView({ projects, todayIso }: { projects: ApiProject[]; todayIso: string }) {
  return (
    <section
      aria-label="Projects list"
      className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)"
      style={{ animationDelay: '300ms' }}
    >
      <div
        aria-hidden="true"
        className={`hidden gap-4 border-b border-border bg-muted/50 px-5 py-3 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase lg:grid ${columns}`}
      >
        <span>Project</span>
        <span>Status</span>
        <span>Priority</span>
        <span>Progress</span>
        <span>Timeline</span>
        <span>Manager</span>
        <span className="text-right">Budget</span>
        <span />
      </div>
      <ul className="divide-y divide-border">
        {projects.map((project) => (
          <li key={project.id}>
            <Link
              href={`/projects/${project.slug || project.id}`}
              className={`group grid grid-cols-2 items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors hover:bg-secondary/40 focus-visible:bg-secondary/40 focus-visible:outline-none ${columns}`}
            >
              <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-[11px] font-bold text-gold-foreground">
                  {project.clientInitials}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold text-foreground group-hover:text-primary">{project.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    <span className="font-mono">{project.code}</span> · {project.clientName}
                  </span>
                </span>
              </div>
              <div>
                <ProjectStatusBadge status={project.status} />
              </div>
              <div className="justify-self-end lg:justify-self-auto">
                <PriorityBadge priority={project.priority} />
              </div>
              <div className="col-span-2 flex items-center gap-3 lg:col-span-1">
                <ProgressBar value={project.progress} status={project.status} label={`${project.name} progress`} />
                <span className="w-9 shrink-0 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                  {project.progress}%
                </span>
              </div>
              <div className="flex flex-col font-mono text-[11px] tabular-nums">
                <span className="text-foreground">
                  {formatProjectDate(project.startDate, false)} – {formatProjectDate(project.deadline, false)}
                </span>
                <DeadlineHint project={project} todayIso={todayIso} />
              </div>
              <div className="flex min-w-0 items-center gap-2 justify-self-end lg:justify-self-auto">
                <ProjectMemberAvatar name={project.managerName} initials={project.managerInitials} size="sm" />
                <span className="truncate text-xs font-medium text-foreground">{project.managerName}</span>
              </div>
              <span className="hidden text-right font-mono text-sm font-semibold text-foreground tabular-nums lg:block">
                {formatCompactProjectCurrency(project.budget)}
              </span>
              <ChevronRight className="hidden size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary lg:block" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
