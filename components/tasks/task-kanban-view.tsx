'use client'

import { MessageSquare, Plus } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { statusLabels, statusOrder, type Task, type TaskStatus } from '@/lib/tasks-data'
import { SubtaskMeter } from './task-list-view'
import { DueLabel, MemberAvatar, PriorityBadge, priorityStyles, StatusIcon, TagPill } from './task-primitives'
import type { TaskActions } from './tasks-workspace'

function KanbanCard({
  task,
  todayIso,
  actions,
  onDragStart,
}: {
  task: Task
  todayIso: string
  actions: TaskActions
  onDragStart: (id: string) => void
}) {
  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', task.id)
        onDragStart(task.id)
      }}
      className="group relative cursor-grab overflow-hidden rounded-xl border border-border bg-card shadow-(--shadow-card) transition-all hover:-translate-y-px hover:border-primary/25 hover:shadow-(--shadow-lift) active:cursor-grabbing"
    >
      <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-0.5', priorityStyles[task.priority].bar)} />
      <button
        type="button"
        onClick={() => actions.open(task.id)}
        className="flex w-full flex-col gap-3 p-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-muted-foreground">{task.key}</span>
          <PriorityBadge priority={task.priority} />
        </div>
        <div className="flex flex-col gap-1">
          <p
            className={cn(
              'text-sm leading-snug font-semibold text-pretty text-foreground group-hover:text-primary',
              task.status === 'done' && 'text-muted-foreground line-through',
            )}
          >
            {task.title}
          </p>
          <p className="text-xs text-muted-foreground">{task.project}</p>
        </div>
        {task.tags.length ? (
          <div className="flex flex-wrap gap-1">
            {task.tags.map((t) => (
              <TagPill key={t}>{t}</TagPill>
            ))}
          </div>
        ) : null}
        {task.subtasks.length ? <SubtaskMeter task={task} /> : null}
        <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-3">
            <DueLabel task={task} todayIso={todayIso} />
            {task.comments.length ? (
              <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                <MessageSquare className="size-3.5" aria-hidden="true" />
                {task.comments.length}
                <span className="sr-only"> comments</span>
              </span>
            ) : null}
          </div>
          <MemberAvatar
            memberId={task.assigneeId}
            name={task.assigneeName}
            initials={task.assigneeInitials}
            isMe={Boolean(actions.currentMemberId && task.assigneeId === actions.currentMemberId)}
            size="sm"
          />
        </div>
      </button>
    </li>
  )
}

export function TaskKanbanView({ tasks, todayIso, actions }: { tasks: Task[]; todayIso: string; actions: TaskActions }) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [overStatus, setOverStatus] = useState<TaskStatus | null>(null)

  function handleDrop(status: TaskStatus, id: string) {
    actions.update(id, { status })
    setDraggingId(null)
    setOverStatus(null)
  }

  return (
    <div className="overflow-x-auto p-4 md:p-5">
      <div className="grid min-w-[960px] grid-cols-4 gap-4">
        {statusOrder.map((status) => {
          const column = tasks.filter((t) => t.status === status)
          const isOver = overStatus === status && draggingId !== null
          return (
            <section
              key={status}
              aria-label={`${statusLabels[status]} column`}
              onDragOver={(e) => {
                e.preventDefault()
                setOverStatus(status)
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverStatus(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                const id = e.dataTransfer.getData('text/plain') || draggingId
                if (id) handleDrop(status, id)
              }}
              className={cn(
                'flex min-h-[420px] flex-col gap-3 rounded-xl border bg-background p-3 transition-colors',
                isOver ? 'border-primary/40 bg-secondary/60' : 'border-border',
              )}
            >
              <header className="flex items-center justify-between px-1">
                <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <StatusIcon status={status} />
                  {statusLabels[status]}
                  <span className="rounded-full bg-card px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums ring-1 ring-border">
                    {column.length}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => actions.create({ status })}
                  className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-primary"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span className="sr-only">Add task to {statusLabels[status]}</span>
                </button>
              </header>
              <ul className="flex flex-col gap-2.5">
                {column.map((t) => (
                  <KanbanCard key={t.id} task={t} todayIso={todayIso} actions={actions} onDragStart={setDraggingId} />
                ))}
              </ul>
              {!column.length ? (
                <p className="rounded-lg border border-dashed border-border px-3 py-8 text-center text-xs text-muted-foreground">
                  Drop tasks here
                </p>
              ) : null}
            </section>
          )
        })}
      </div>
    </div>
  )
}
