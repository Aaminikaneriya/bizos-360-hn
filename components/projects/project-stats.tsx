import { CircleCheckBig, CirclePause, FolderKanban, Rocket, type LucideIcon } from 'lucide-react'
import type { ApiProject } from '@/lib/project-types'
import { cn } from '@/lib/utils'

type Stat = { id: string; label: string; value: number; hint: string; icon: LucideIcon; tone: 'primary' | 'gold' }

export function ProjectStats({ projects }: { projects: ApiProject[] }) {
  const total = projects.length
  const active = projects.filter((p) => p.status === 'active')
  const completed = projects.filter((p) => p.status === 'completed').length
  const onHold = projects.filter((p) => p.status === 'on_hold').length
  const planning = projects.filter((p) => p.status === 'planning').length
  const avgProgress = active.length ? Math.round(active.reduce((s, p) => s + p.progress, 0) / active.length) : 0

  const stats: Stat[] = [
    { id: 'total', label: 'Total projects', value: total, hint: `${planning} in planning`, icon: FolderKanban, tone: 'primary' },
    { id: 'active', label: 'Active projects', value: active.length, hint: `${avgProgress}% average progress`, icon: Rocket, tone: 'primary' },
    {
      id: 'completed',
      label: 'Completed',
      value: completed,
      hint: `${total ? Math.round((completed / total) * 100) : 0}% of portfolio`,
      icon: CircleCheckBig,
      tone: 'primary',
    },
    { id: 'hold', label: 'On hold', value: onHold, hint: onHold ? 'Awaiting client input' : 'Nothing paused', icon: CirclePause, tone: 'gold' },
  ]

  return (
    <section aria-label="Project metrics" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {stats.map((s, i) => {
        const Icon = s.icon
        return (
          <article
            key={s.id}
            className="reveal group flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-(--shadow-lift)"
            style={{ animationDelay: `${60 + i * 50}ms` }}
          >
            <span
              className={cn(
                'flex size-10 items-center justify-center rounded-xl transition-colors',
                s.tone === 'gold'
                  ? 'bg-gold-soft text-gold-foreground'
                  : 'bg-secondary text-primary group-hover:bg-primary group-hover:text-primary-foreground',
              )}
            >
              <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-medium text-muted-foreground">{s.label}</h3>
              <p className="text-[28px] leading-tight font-semibold tracking-tight text-foreground tabular-nums">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.hint}</p>
            </div>
          </article>
        )
      })}
    </section>
  )
}
