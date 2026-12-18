import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { deadlines } from '@/lib/dashboard-data'
import { Panel, PanelLink } from './panel'

export function UpcomingDeadlines({ className }: { className?: string }) {
  return (
    <Panel
      id="deadlines"
      title="Upcoming deadlines"
      description="Next 30 days"
      action={<PanelLink href="/tasks">Calendar</PanelLink>}
      className={className}
      delay={640}
      bodyClassName="px-3 pb-3"
    >
      <ul className="flex flex-col gap-1">
        {deadlines.map((d) => {
          const urgent = d.daysLeft <= 5
          return (
            <li key={d.id}>
              <Link
                href="/tasks"
                className="group flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <span
                  className={cn(
                    'flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border',
                    urgent ? 'border-gold/40 bg-gold-soft' : 'border-border bg-background',
                  )}
                >
                  <span
                    className={cn(
                      'font-mono text-[10px] font-medium uppercase',
                      urgent ? 'text-gold-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {d.month}
                  </span>
                  <span className="text-base leading-none font-semibold text-foreground tabular-nums">{d.day}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-semibold text-foreground">{d.title}</span>
                  <span className="truncate text-xs text-muted-foreground">{d.project}</span>
                </span>
                <span
                  className={cn(
                    'shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums',
                    urgent ? 'bg-gold-soft text-gold-foreground' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {d.daysLeft}d left
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
