import { CalendarDays, Plus } from 'lucide-react'
import { isOverdue, type Task } from '@/lib/tasks-data'

export function TasksHeader({
  today,
  tasks,
  todayIso,
  onCreate,
}: {
  today: Date
  tasks: Task[]
  todayIso: string
  onCreate: () => void
}) {
  const date = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(today)
  const open = tasks.filter((t) => t.status !== 'done')
  const projectCount = new Set(open.map((t) => t.project)).size
  const dueToday = open.filter((t) => t.dueDate === todayIso).length
  const overdue = tasks.filter((t) => isOverdue(t, todayIso)).length

  return (
    <div className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-2">
        <p className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <CalendarDays className="size-4 text-gold" aria-hidden="true" />
          <time dateTime={todayIso}>{date}</time>
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-balance text-foreground md:text-[28px]">Tasks</h2>
        <p className="max-w-xl text-sm leading-relaxed text-pretty text-muted-foreground">
          {`${open.length} open tasks across ${projectCount} projects. ${dueToday} due today${overdue ? ` and ${overdue} overdue` : ''}.`}
        </p>
      </div>
      <button
        type="button"
        onClick={onCreate}
        className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:shadow-(--shadow-lift) focus-visible:outline-2 focus-visible:outline-offset-2 md:self-auto"
      >
        <Plus className="size-4" aria-hidden="true" />
        New task
      </button>
    </div>
  )
}
