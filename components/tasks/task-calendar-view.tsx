'use client'

import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { addDays, parseISODate, toISODate, type Task } from '@/lib/tasks-data'
import { MemberAvatar, PriorityBadge, priorityStyles, StatusIcon } from './task-primitives'
import type { TaskActions } from './tasks-workspace'

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MAX_PER_DAY = 3

function buildMonthGrid(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const offset = (first.getDay() + 6) % 7
  const start = addDays(first, -offset)
  const lastOfMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const cells = Math.ceil((offset + lastOfMonth.getDate()) / 7) * 7
  return Array.from({ length: cells }, (_, i) => addDays(start, i))
}

export function TaskCalendarView({ tasks, today, actions }: { tasks: Task[]; today: Date; actions: TaskActions }) {
  const todayIso = toISODate(today)
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selectedIso, setSelectedIso] = useState(todayIso)
  const [overIso, setOverIso] = useState<string | null>(null)

  const days = buildMonthGrid(month)
  const byDate = new Map<string, Task[]>()
  for (const t of tasks) byDate.set(t.dueDate, [...(byDate.get(t.dueDate) ?? []), t])

  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(month)
  const selectedLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(
    parseISODate(selectedIso),
  )
  const selectedTasks = byDate.get(selectedIso) ?? []

  function shiftMonth(delta: number) {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1))
  }

  return (
    <div className="flex flex-col xl:flex-row">
      <div className="min-w-0 flex-1 p-4 md:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-foreground" aria-live="polite">
            {monthLabel}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setMonth(new Date(today.getFullYear(), today.getMonth(), 1))
                setSelectedIso(todayIso)
              }}
              className="h-8 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:border-primary/30 hover:bg-secondary/50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span className="sr-only">Previous month</span>
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
              <span className="sr-only">Next month</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[720px] overflow-hidden rounded-xl border border-border">
            <div className="grid grid-cols-7 border-b border-border bg-background">
              {weekdays.map((d) => (
                <div key={d} className="px-2.5 py-2 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day, i) => {
                const iso = toISODate(day)
                const inMonth = day.getMonth() === month.getMonth()
                const dayTasks = byDate.get(iso) ?? []
                const isToday = iso === todayIso
                const isSelected = iso === selectedIso
                const extra = dayTasks.length - MAX_PER_DAY
                return (
                  <div
                    key={iso}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setOverIso(iso)
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverIso(null)
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      const id = e.dataTransfer.getData('text/plain')
                      if (id) actions.update(id, { dueDate: iso })
                      setOverIso(null)
                    }}
                    className={cn(
                      'flex min-h-28 flex-col gap-1 border-border p-1.5 transition-colors',
                      i % 7 !== 6 && 'border-r',
                      i < days.length - 7 && 'border-b',
                      inMonth ? 'bg-card' : 'bg-background/70',
                      isSelected && 'bg-secondary/50',
                      overIso === iso && 'bg-secondary',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedIso(iso)}
                      aria-pressed={isSelected}
                      aria-label={`${new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(day)}, ${dayTasks.length} tasks`}
                      className={cn(
                        'flex size-7 items-center justify-center self-start rounded-full font-mono text-xs tabular-nums transition-colors',
                        isToday
                          ? 'bg-primary font-semibold text-primary-foreground'
                          : inMonth
                            ? 'text-foreground hover:bg-muted'
                            : 'text-muted-foreground/60 hover:bg-muted',
                      )}
                    >
                      {day.getDate()}
                    </button>
                    {dayTasks.slice(0, MAX_PER_DAY).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move'
                          e.dataTransfer.setData('text/plain', t.id)
                        }}
                        onClick={() => actions.open(t.id)}
                        className={cn(
                          'flex w-full items-center gap-1.5 truncate rounded-md border border-border bg-background px-1.5 py-1 text-left text-[11px] font-medium text-foreground transition-colors hover:border-primary/30 hover:bg-secondary',
                          t.status === 'done' && 'text-muted-foreground line-through',
                        )}
                      >
                        <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', priorityStyles[t.priority].dot)} />
                        <span className="truncate">{t.title}</span>
                      </button>
                    ))}
                    {extra > 0 ? (
                      <button
                        type="button"
                        onClick={() => setSelectedIso(iso)}
                        className="self-start rounded px-1.5 text-[11px] font-semibold text-primary hover:underline"
                      >
                        +{extra} more
                      </button>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Drag a task onto another day to reschedule it.</p>
      </div>

      <aside
        aria-label="Selected day"
        className="flex flex-col gap-3 border-t border-border p-4 md:p-5 xl:w-80 xl:shrink-0 xl:border-t-0 xl:border-l"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5">
            <p className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              {selectedIso === todayIso ? 'Today' : 'Agenda'}
            </p>
            <h3 className="text-sm font-semibold text-foreground">{selectedLabel}</h3>
          </div>
          <button
            type="button"
            onClick={() => actions.create({ dueDate: selectedIso })}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/30 hover:bg-secondary/50"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add
          </button>
        </div>
        {selectedTasks.length ? (
          <ul className="flex flex-col gap-2">
            {selectedTasks.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => actions.open(t.id)}
                  className="flex w-full flex-col gap-2 rounded-xl border border-border bg-background p-3 text-left transition-colors hover:border-primary/30 hover:bg-secondary/40"
                >
                  <span className="flex items-center gap-2">
                    <StatusIcon status={t.status} />
                    <span
                      className={cn(
                        'truncate text-sm font-semibold text-foreground',
                        t.status === 'done' && 'text-muted-foreground line-through',
                      )}
                    >
                      {t.title}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-muted-foreground">{t.project}</span>
                    <span className="flex items-center gap-2">
                      <PriorityBadge priority={t.priority} />
                      <MemberAvatar
                        memberId={t.assigneeId}
                        name={t.assigneeName}
                        initials={t.assigneeInitials}
                        isMe={Boolean(actions.currentMemberId && t.assigneeId === actions.currentMemberId)}
                        size="sm"
                      />
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">
            No tasks due on this day.
          </p>
        )}
      </aside>
    </div>
  )
}
