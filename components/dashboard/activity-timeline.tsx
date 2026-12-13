import { CalendarClock, CheckCircle2, CircleDollarSign, MessageSquare, UserPlus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { activities, type Activity } from '@/lib/dashboard-data'
import { Panel, PanelLink } from './panel'

const typeMeta: Record<Activity['type'], { icon: typeof CheckCircle2; className: string }> = {
  payment: { icon: CircleDollarSign, className: 'bg-primary text-primary-foreground' },
  task: { icon: CheckCircle2, className: 'bg-secondary text-primary' },
  client: { icon: UserPlus, className: 'bg-gold-soft text-gold-foreground' },
  comment: { icon: MessageSquare, className: 'bg-muted text-muted-foreground' },
  leave: { icon: CalendarClock, className: 'bg-muted text-muted-foreground' },
}

export function ActivityTimeline({ className }: { className?: string }) {
  return (
    <Panel
      id="activity"
      title="Recent activity"
      description="Across clients, projects and team"
      action={<PanelLink href="/reports">View log</PanelLink>}
      className={className}
      delay={560}
    >
      <ol className="relative flex flex-col">
        {activities.map((a, idx) => {
          const meta = typeMeta[a.type]
          const Icon = meta.icon
          return (
            <li key={a.id} className="relative flex gap-4 pb-5 last:pb-0">
              {idx < activities.length - 1 ? (
                <span aria-hidden="true" className="absolute top-9 bottom-0 left-4 w-px -translate-x-1/2 bg-border" />
              ) : null}
              <span
                className={cn('relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-card', meta.className)}
              >
                <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
                  <span className="font-semibold text-foreground">{a.actor}</span> {a.action}{' '}
                  <span className="font-medium text-foreground">{a.target}</span>
                </p>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{a.time}</span>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
