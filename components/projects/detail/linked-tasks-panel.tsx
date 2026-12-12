'use client'

import { ListChecks } from 'lucide-react'
import Link from 'next/link'
import { useMemo } from 'react'
import { Panel } from '@/components/dashboard/panel'
import { DueLabel, MemberAvatar, PriorityBadge, StatusBadge } from '@/components/tasks/task-primitives'
import { createSeedTasks, statusOrder } from '@/lib/tasks-data'
import type { Project } from '@/lib/projects-data'

export function LinkedTasksPanel({ project, todayIso }: { project: Project; todayIso: string }) {
  const tasks = useMemo(
    () =>
      createSeedTasks(new Date())
        .filter((t) => t.project === project.name)
        .sort((a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status) || a.dueDate.localeCompare(b.dueDate)),
    [project.name],
  )
  const done = tasks.filter((t) => t.status === 'done').length

  return (
    <Panel
      id="linked-tasks"
      title="Linked tasks"
      description={tasks.length ? `${done} of ${tasks.length} tasks done` : 'No tasks linked yet'}
      delay={200}
      bodyClassName="px-0 pb-2"
      action={
        <Link
          href="/tasks"
          className="inline-flex items-center rounded-md px-2 py-1 text-sm font-medium text-primary transition-colors hover:bg-secondary"
        >
          Open tasks
        </Link>
      }
    >
      {tasks.length ? (
        <ul className="divide-y divide-border border-t border-border">
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-muted/60">
              <div className="flex min-w-0 flex-1 basis-60 flex-col">
                <span className="font-mono text-[10px] text-muted-foreground">{task.key}</span>
                <span className={task.status === 'done' ? 'truncate text-sm font-medium text-muted-foreground line-through' : 'truncate text-sm font-medium text-foreground'}>
                  {task.title}
                </span>
              </div>
              <StatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
              <DueLabel task={task} todayIso={todayIso} className="w-20" />
              <MemberAvatar memberId={task.assigneeId} size="sm" />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mx-5 mb-3 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-10 text-center">
          <ListChecks className="size-6 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Tasks assigned to this project will appear here.</p>
        </div>
      )}
    </Panel>
  )
}
