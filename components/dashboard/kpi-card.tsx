import {
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  CircleDollarSign,
  FolderKanban,
  ListChecks,
  Sparkles,
  UserRoundCheck,
  UsersRound,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Kpi } from '@/lib/dashboard-data'

const icons = {
  clients: UsersRound,
  projects: FolderKanban,
  tasks: ListChecks,
  revenue: CircleDollarSign,
  active: UserRoundCheck,
  leads: Sparkles,
  followups: BellRing,
}

function Sparkline({ points, id }: { points: number[]; id: string }) {
  const w = 96
  const h = 32
  const min = Math.min(...points)
  const max = Math.max(...points)
  const range = max - min || 1
  const coords = points.map((p, i) => [(i / (points.length - 1)) * w, h - 2 - ((p - min) / range) * (h - 4)])
  const line = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${w},${h} L0,${h} Z`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-24" aria-hidden="true">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${id})`} />
      <path d={line} fill="none" stroke="var(--primary)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function KpiCard({ kpi, delay = 0 }: { kpi: Kpi; delay?: number }) {
  const Icon = icons[kpi.icon]
  // Fewer pending tasks is good, so a negative delta is shown as positive for that metric.
  const isGood = kpi.icon === 'tasks' || kpi.icon === 'followups' ? kpi.delta < 0 : kpi.delta >= 0
  const Arrow = kpi.delta >= 0 ? ArrowUpRight : ArrowDownRight

  return (
    <article
      className="reveal group flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-(--shadow-lift)"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
          <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <Sparkline points={kpi.trend} id={kpi.id} />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium text-muted-foreground">{kpi.label}</h3>
        <p className="text-[28px] leading-tight font-semibold tracking-tight text-foreground tabular-nums">{kpi.value}</p>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span
          className={cn(
            'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono font-medium tabular-nums',
            isGood ? 'bg-secondary text-primary' : 'bg-gold-soft text-gold-foreground',
          )}
        >
          <Arrow className="size-3.5" aria-hidden="true" />
          {Math.abs(kpi.delta)}%
          <span className="sr-only">{kpi.delta >= 0 ? 'increase' : 'decrease'}</span>
        </span>
        <span className="text-muted-foreground">{kpi.deltaLabel}</span>
      </div>
    </article>
  )
}
