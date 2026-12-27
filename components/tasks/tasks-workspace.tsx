'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import {
  priorityOrder,
  toISODate,
  type Task,
  type TaskStatus,
  type TaskView,
} from '@/lib/tasks-data'
import { TaskCalendarView } from './task-calendar-view'
import { TaskDetailSheet, type TaskDetailUpdatePatch } from './task-detail-sheet'
import { TaskFormDialog, type TaskDraft } from './task-form-dialog'
import { TaskKanbanView } from './task-kanban-view'
import { TaskListView } from './task-list-view'
import { TaskStats } from './task-stats'
import { emptyFilters, TaskToolbar, type TaskFilters, type TaskSort } from './task-toolbar'
import { TasksHeader } from './tasks-header'

type TeamOption = { id: string; name: string; initials?: string }

export type TaskActions = {
  currentMemberId: string
  open: (id: string) => void
  update: (id: string, patch: TaskDetailUpdatePatch) => Promise<void>
  toggleDone: (id: string) => Promise<void>
  create: (preset?: Partial<TaskDraft>) => void
}

function matchesFilters(task: Task, query: string, filters: TaskFilters, currentMemberId: string, members: TeamOption[]) {
  if (filters.onlyMine && currentMemberId && task.assigneeId !== currentMemberId) return false
  if (filters.statuses.length && !filters.statuses.includes(task.status)) return false
  if (filters.priorities.length && !filters.priorities.includes(task.priority)) return false
  if (filters.assignees.length && !filters.assignees.includes(task.assigneeId)) return false
  if (filters.projects.length && !filters.projects.includes(task.project)) return false
  if (!query) return true
  const memberName = task.assigneeName || members.find((m) => m.id === task.assigneeId)?.name || ''
  const haystack = [task.title, task.key, task.project, task.description, memberName, ...task.tags]
    .join(' ')
    .toLowerCase()
  return haystack.includes(query)
}

function sortTasks(tasks: Task[], sort: TaskSort) {
  const sorted = [...tasks]
  if (sort === 'due') sorted.sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  if (sort === 'priority')
    sorted.sort((a, b) => priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority) || a.dueDate.localeCompare(b.dueDate))
  if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title))
  return sorted
}

export function TasksWorkspace() {
  const session = useSession()
  const [today] = useState(() => new Date())
  const todayIso = toISODate(today)
  const [tasks, setTasks] = useState<Task[]>([])
  const [members, setMembers] = useState<TeamOption[]>([])
  const [projects, setProjects] = useState<string[]>(['Internal'])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [view, setView] = useState<TaskView>('list')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<TaskFilters>(emptyFilters)
  const [sort, setSort] = useState<TaskSort>('due')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [formPreset, setFormPreset] = useState<Partial<TaskDraft>>({})
  const { message, notify, dismiss } = useToast()

  const currentMemberId = session.membership?.id || ''
  const canDelete = Boolean(session.membership && ['Owner', 'Admin', 'Manager'].includes(session.membership.role))

  const fetchTasksData = useCallback(async () => {
    const [taskRes, teamRes, projRes] = await Promise.all([
      apiFetch<{ tasks: Task[] }>('/api/tasks'),
      apiFetch<{ members: TeamOption[] }>('/api/team'),
      apiFetch<{ projects: { name: string }[] }>('/api/projects'),
    ])
    const teamList = teamRes.members.length
      ? teamRes.members
      : session.membership && session.user
        ? [{ id: session.membership.id, name: session.user.name, initials: session.user.initials }]
        : []
    const projectNames = Array.from(new Set(['Internal', ...projRes.projects.map((p) => p.name)]))
    return { tasks: taskRes.tasks, members: teamList, projects: projectNames }
  }, [session.membership, session.user])

  const loadTasksWorkspace = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const next = await fetchTasksData()
      setTasks(next.tasks)
      setMembers(next.members)
      setProjects(next.projects)
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load workspace tasks.')
    } finally {
      setLoading(false)
    }
  }, [fetchTasksData])

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let active = true
    fetchTasksData()
      .then((next) => {
        if (!active) return
        setTasks(next.tasks)
        setMembers(next.members)
        setProjects(next.projects)
        setLoadError(null)
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load workspace tasks.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, session.workspace?.id, fetchTasksData])

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sortTasks(
      tasks.filter((t) => matchesFilters(t, q, filters, currentMemberId, members)),
      sort,
    )
  }, [tasks, query, filters, sort, currentMemberId, members])

  const selectedTask = tasks.find((t) => t.id === selectedId) ?? null

  const updateTask = useCallback(
    async (id: string, patch: TaskDetailUpdatePatch) => {
      const previous = tasks
      const payload: Record<string, unknown> = {}
      if (patch.title !== undefined) payload.title = patch.title
      if (patch.description !== undefined) payload.description = patch.description
      if (patch.status !== undefined) payload.status = patch.status
      if (patch.priority !== undefined) payload.priority = patch.priority
      if (patch.assigneeId !== undefined) payload.assigneeId = patch.assigneeId
      if (patch.project !== undefined) payload.projectName = patch.project
      if (patch.dueDate !== undefined) payload.dueDate = patch.dueDate
      if (patch.tags !== undefined) payload.tags = patch.tags
      if (patch.subtasks !== undefined) payload.subtasks = patch.subtasks
      if (patch.addComment !== undefined) payload.addComment = patch.addComment

      if (!patch.addComment) {
        setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
      }

      try {
        const res = await apiFetch<{ task: Task }>(`/api/tasks/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setTasks((prev) => prev.map((t) => (t.id === id ? res.task : t)))
        if (patch.addComment) notify('Comment posted')
      } catch (err) {
        setTasks(previous)
        notify(err instanceof ApiClientError ? err.message : 'Unable to update task.')
      }
    },
    [tasks, notify],
  )

  const actions: TaskActions = {
    currentMemberId,
    open: (id) => setSelectedId(id),
    update: updateTask,
    toggleDone: async (id) => {
      const target = tasks.find((t) => t.id === id)
      if (!target) return
      const nextStatus: TaskStatus = target.status === 'done' ? 'todo' : 'done'
      await updateTask(id, { status: nextStatus })
    },
    create: (preset = {}) => {
      setFormPreset(preset)
      setFormOpen(true)
    },
  }

  async function handleCreate(draft: TaskDraft) {
    const res = await apiFetch<{ task: Task }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: draft.title,
        description: draft.description,
        status: draft.status,
        priority: draft.priority,
        assigneeId: draft.assigneeId || undefined,
        projectName: draft.project || 'Internal',
        dueDate: draft.dueDate,
        tags: draft.tags,
      }),
    })
    setTasks((prev) => [res.task, ...prev])
    notify(`Created ${res.task.key} · ${res.task.title}`)
  }

  async function handleDelete(id: string) {
    try {
      await apiFetch(`/api/tasks/${id}`, { method: 'DELETE' })
      setTasks((prev) => prev.filter((t) => t.id !== id))
      setSelectedId(null)
      notify('Task deleted')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to delete task.')
    }
  }

  const hasActiveFilters =
    query.trim().length > 0 ||
    filters.onlyMine ||
    filters.statuses.length + filters.priorities.length + filters.assignees.length + filters.projects.length > 0

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="h-20 w-72 animate-pulse rounded-2xl bg-muted" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-10 text-center">
        <p className="text-sm font-medium text-destructive">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadTasksWorkspace()}
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <>
      <TasksHeader today={today} tasks={tasks} todayIso={todayIso} onCreate={() => actions.create()} />
      <TaskStats tasks={tasks} todayIso={todayIso} />

      <section
        aria-label="Task workspace"
        className="reveal flex flex-col rounded-2xl border border-border bg-card shadow-(--shadow-card)"
        style={{ animationDelay: '260ms' }}
      >
        <TaskToolbar
          view={view}
          onViewChange={setView}
          query={query}
          onQueryChange={setQuery}
          filters={filters}
          onFiltersChange={setFilters}
          sort={sort}
          onSortChange={setSort}
          resultCount={visibleTasks.length}
          totalCount={tasks.length}
          members={members}
          projects={projects}
        />

        {view === 'list' ? (
          <TaskListView
            tasks={visibleTasks}
            todayIso={todayIso}
            actions={actions}
            emptyMessage={hasActiveFilters ? 'No tasks match your search or filters.' : 'No tasks yet. Create your first task to get started.'}
            onClearFilters={
              hasActiveFilters
                ? () => {
                    setQuery('')
                    setFilters(emptyFilters)
                  }
                : undefined
            }
          />
        ) : null}
        {view === 'kanban' ? <TaskKanbanView tasks={visibleTasks} todayIso={todayIso} actions={actions} /> : null}
        {view === 'calendar' ? <TaskCalendarView tasks={visibleTasks} today={today} actions={actions} /> : null}
      </section>

      <TaskDetailSheet
        task={selectedTask}
        todayIso={todayIso}
        members={members}
        projects={projects}
        currentMemberId={currentMemberId}
        canDelete={canDelete}
        onClose={() => setSelectedId(null)}
        onUpdate={actions.update}
        onDelete={handleDelete}
      />
      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        preset={formPreset}
        todayIso={todayIso}
        members={members}
        projects={projects}
        defaultAssigneeId={currentMemberId || members[0]?.id || ''}
        onSubmit={handleCreate}
      />
      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
