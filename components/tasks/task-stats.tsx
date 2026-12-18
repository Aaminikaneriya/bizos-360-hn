import { AlarmClock, CircleCheckBig, ListTodo, TriangleAlert, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isOverdue, type Task } from '@/lib/tasks-data'

type Stat = {
  label: string
  value: string
  detail: string
  icon: LucideIcon
  tone: 'primary' | 'gold' | 'destructive'
}

const toneStyles: Record<Stat['tone'], string> = {
  primary: 'bg-secondary text-primary',
  gold: 'bg-gold-soft text-gold-foreground',
  destructive: 'bg-destructive/10 text-destructive',
}

export function TaskStats({ tasks, todayIso }: { tasks: Task[]; todayIso: string }) {
  const open = tasks.filter((t) => t.status !== 'done')
  const inProgress = open.filter((t) => t.status === 'in_progress').length
  const dueToday = open.filter((t) => t.dueDate === todayIso)
  const overdue = tasks.filter((t) => isOverdue(t, todayIso))
  const done = tasks.length - open.length
  const completion = tasks.length ? Math.round((done / tasks.length) * 100) : 0

  const stats: Stat[] = [
    { label: 'Open tasks', value: String(open.length), detail: `${inProgress} in progress`, icon: ListTodo, tone: 'primary' },
    {
      label: 'Due today',
      value: String(dueToday.length),
      detail: `${dueToday.filter((t) => t.priority === 'urgent').length} marked urgent`,
      icon: AlarmClock,
      tone: 'gold',
    },
    {
      label: 'Overdue',
      value: String(overdue.length),
      detail: overdue.length ? 'Needs attention' : 'All on schedule',
      icon: TriangleAlert,
      tone: 'destructive',
    },
    { label: 'Completed', value: `${completion}%`, detail: `${done} of ${tasks.length} tasks`, icon: CircleCheckBig, tone: 'primary' },
  ]

  return (
    <section aria-label="Task summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {stats.map((s, i) => {
        const Icon = s.icon
        return (
          <article
            key={s.label}
            className="reveal flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card) md:p-5"
            style={{ animationDelay: `${60 + i * 50}ms` }}
          >
            <span className={cn('hidden size-10 shrink-0 items-center justify-center rounded-xl sm:flex', toneStyles[s.tone])}>
              <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h3 className="text-sm font-medium text-muted-foreground">{s.label}</h3>
              <p className="text-2xl leading-tight font-semibold tracking-tight text-foreground tabular-nums">{s.value}</p>
              <p className="truncate text-xs text-muted-foreground">{s.detail}</p>
            </div>
          </article>
        )
      })}
    </section>
  )
}
