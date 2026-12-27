'use client'

import { ChevronDown, MessageSquare, Plus } from 'lucide-react'
import { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import { statusLabels, statusOrder, type Task, type TaskStatus } from '@/lib/tasks-data'
import { DueLabel, MemberAvatar, PriorityBadge, StatusIcon, TagPill } from './task-primitives'
import type { TaskActions } from './tasks-workspace'

export function SubtaskMeter({ task }: { task: Task }) {
  if (!task.subtasks.length) return <span className="text-xs text-muted-foreground">—</span>
  const done = task.subtasks.filter((s) => s.done).length
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${(done / task.subtasks.length) * 100}%` }} />
      </span>
      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
        {done}/{task.subtasks.length}
        <span className="sr-only"> subtasks complete</span>
      </span>
    </span>
  )
}

function TaskRow({ task, todayIso, actions }: { task: Task; todayIso: string; actions: TaskActions }) {
  const done = task.status === 'done'
  return (
    <tr
      onClick={() => actions.open(task.id)}
      className="group cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-background/70"
    >
      <td className="w-10 py-3 pr-1 pl-5 align-top md:align-middle" onClick={(e) => e.stopPropagation()}>
        <Checkbox
          checked={done}
          onCheckedChange={() => actions.toggleDone(task.id)}
          aria-label={done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
          className="mt-0.5 size-[18px] rounded-full md:mt-0"
        />
      </td>
      <td className="py-3 pr-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-muted-foreground">{task.key}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                actions.open(task.id)
              }}
              className={cn(
                'truncate text-left text-sm font-semibold text-foreground underline-offset-4 group-hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2',
                done && 'text-muted-foreground line-through',
              )}
            >
              {task.title}
            </button>
            {task.comments.length ? (
              <span className="hidden items-center gap-0.5 text-[11px] text-muted-foreground sm:inline-flex">
                <MessageSquare className="size-3.5" aria-hidden="true" />
                {task.comments.length}
                <span className="sr-only"> comments</span>
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {task.tags.map((t) => (
              <TagPill key={t}>{t}</TagPill>
            ))}
            <span className="flex items-center gap-2 md:hidden">
              <PriorityBadge priority={task.priority} />
              <DueLabel task={task} todayIso={todayIso} />
            </span>
          </div>
        </div>
      </td>
      <td className="hidden px-3 py-3 text-sm whitespace-nowrap text-muted-foreground lg:table-cell">{task.project}</td>
      <td className="hidden px-3 py-3 md:table-cell">
        <MemberAvatar
          memberId={task.assigneeId}
          name={task.assigneeName}
          initials={task.assigneeInitials}
          isMe={Boolean(actions.currentMemberId && task.assigneeId === actions.currentMemberId)}
        />
      </td>
      <td className="hidden px-3 py-3 md:table-cell">
        <PriorityBadge priority={task.priority} />
      </td>
      <td className="hidden px-3 py-3 xl:table-cell">
        <SubtaskMeter task={task} />
      </td>
      <td className="hidden py-3 pr-5 pl-3 text-right md:table-cell">
        <DueLabel task={task} todayIso={todayIso} />
      </td>
    </tr>
  )
}

function StatusGroup({
  status,
  tasks,
  todayIso,
  actions,
}: {
  status: TaskStatus
  tasks: Task[]
  todayIso: string
  actions: TaskActions
}) {
  const [collapsed, setCollapsed] = useState(status === 'done')
  const groupId = `group-${status}`

  return (
    <tbody>
      <tr className="border-b border-border bg-background/60">
        <th scope="colgroup" colSpan={7} className="px-5 py-2 text-left">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-expanded={!collapsed}
              aria-controls={groupId}
              className="inline-flex items-center gap-2 rounded-md py-1 pr-2 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ChevronDown
                className={cn('size-4 text-muted-foreground transition-transform', collapsed && '-rotate-90')}
                aria-hidden="true"
              />
              <StatusIcon status={status} />
              {statusLabels[status]}
              <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                {tasks.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => actions.create({ status })}
              className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add<span className="sr-only"> task to {statusLabels[status]}</span>
            </button>
          </div>
        </th>
      </tr>
      {!collapsed
        ? tasks.map((t) => <TaskRow key={t.id} task={t} todayIso={todayIso} actions={actions} />)
        : null}
      {!collapsed && !tasks.length ? (
        <tr className="border-b border-border">
          <td colSpan={7} className="px-5 py-4 text-center text-sm text-muted-foreground">
            Nothing here yet.
          </td>
        </tr>
      ) : null}
    </tbody>
  )
}

export function TaskListView({
  tasks,
  todayIso,
  actions,
  emptyMessage,
  onClearFilters,
}: {
  tasks: Task[]
  todayIso: string
  actions: TaskActions
  emptyMessage: string
  onClearFilters?: () => void
}) {
  if (!tasks.length) {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-16 text-center">
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        {onClearFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-secondary"
          >
            Clear search and filters
          </button>
        ) : null}
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Tasks grouped by status</caption>
        <thead>
          <tr className="border-b border-border text-left font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
            <th scope="col" className="py-2.5 pl-5 font-medium">
              <span className="sr-only">Done</span>
            </th>
            <th scope="col" className="py-2.5 pr-3 font-medium">Task</th>
            <th scope="col" className="hidden px-3 py-2.5 font-medium lg:table-cell">Project</th>
            <th scope="col" className="hidden px-3 py-2.5 font-medium md:table-cell">Owner</th>
            <th scope="col" className="hidden px-3 py-2.5 font-medium md:table-cell">Priority</th>
            <th scope="col" className="hidden px-3 py-2.5 font-medium xl:table-cell">Subtasks</th>
            <th scope="col" className="hidden py-2.5 pr-5 pl-3 text-right font-medium md:table-cell">Due</th>
          </tr>
        </thead>
        {statusOrder.map((status) => (
          <StatusGroup
            key={status}
            status={status}
            tasks={tasks.filter((t) => t.status === status)}
            todayIso={todayIso}
            actions={actions}
          />
        ))}
      </table>
    </div>
  )
}
