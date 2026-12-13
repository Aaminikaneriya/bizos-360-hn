'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  createSeedTasks,
  currentMemberId,
  getMember,
  priorityOrder,
  toISODate,
  type Task,
  type TaskStatus,
  type TaskView,
} from '@/lib/tasks-data'
import { TaskCalendarView } from './task-calendar-view'
import { TaskDetailSheet } from './task-detail-sheet'
import { TaskFormDialog, type TaskDraft } from './task-form-dialog'
import { TaskKanbanView } from './task-kanban-view'
import { TaskListView } from './task-list-view'
import { TaskStats } from './task-stats'
import { emptyFilters, TaskToolbar, type TaskFilters, type TaskSort } from './task-toolbar'
import { TasksHeader } from './tasks-header'

export type TaskActions = {
  open: (id: string) => void
  update: (id: string, patch: Partial<Task>) => void
  toggleDone: (id: string) => void
  create: (preset?: Partial<TaskDraft>) => void
}

function matchesFilters(task: Task, query: string, filters: TaskFilters) {
  if (filters.onlyMine && task.assigneeId !== currentMemberId) return false
  if (filters.statuses.length && !filters.statuses.includes(task.status)) return false
  if (filters.priorities.length && !filters.priorities.includes(task.priority)) return false
  if (filters.assignees.length && !filters.assignees.includes(task.assigneeId)) return false
  if (filters.projects.length && !filters.projects.includes(task.project)) return false
  if (!query) return true
  const haystack = [task.title, task.key, task.project, task.description, getMember(task.assigneeId).name, ...task.tags]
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
  const [today] = useState(() => new Date())
  const todayIso = toISODate(today)
  const [tasks, setTasks] = useState<Task[]>(() => createSeedTasks(today))
  const [tasksHydrated, setTasksHydrated] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('bizos_tasks_v1')
      if (raw) setTasks(JSON.parse(raw) as Task[])
    } catch {
      // Keep seed tasks
    } finally {
      setTasksHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!tasksHydrated) return
    try {
      window.localStorage.setItem('bizos_tasks_v1', JSON.stringify(tasks))
    } catch {
      // Ignore quota errors
    }
  }, [tasks, tasksHydrated])
  const [view, setView] = useState<TaskView>('list')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<TaskFilters>(emptyFilters)
  const [sort, setSort] = useState<TaskSort>('due')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [formPreset, setFormPreset] = useState<Partial<TaskDraft>>({})

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sortTasks(
      tasks.filter((t) => matchesFilters(t, q, filters)),
      sort,
    )
  }, [tasks, query, filters, sort])

  const selectedTask = tasks.find((t) => t.id === selectedId) ?? null

  const actions: TaskActions = {
    open: (id) => setSelectedId(id),
    update: (id, patch) => setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t))),
    toggleDone: (id) =>
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: (t.status === 'done' ? 'todo' : 'done') as TaskStatus } : t)),
      ),
    create: (preset = {}) => {
      setFormPreset(preset)
      setFormOpen(true)
    },
  }

  function handleCreate(draft: TaskDraft) {
    setTasks((prev) => {
      const nextNumber = Math.max(139, ...prev.map((t) => Number(t.key.split('-')[1]) || 0)) + 1
      const task: Task = {
        ...draft,
        id: `t-${Date.now()}`,
        key: `BZ-${nextNumber}`,
        subtasks: [],
        comments: [],
      }
      return [task, ...prev]
    })
  }

  function handleDelete(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id))
    setSelectedId(null)
  }

  const hasActiveFilters =
    query.trim().length > 0 ||
    filters.onlyMine ||
    filters.statuses.length + filters.priorities.length + filters.assignees.length + filters.projects.length > 0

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
        />

        {view === 'list' ? (
          <TaskListView
            tasks={visibleTasks}
            todayIso={todayIso}
            actions={actions}
            emptyMessage={hasActiveFilters ? 'No tasks match your search or filters.' : 'No tasks yet.'}
            onClearFilters={hasActiveFilters ? () => {
              setQuery('')
              setFilters(emptyFilters)
            } : undefined}
          />
        ) : null}
        {view === 'kanban' ? <TaskKanbanView tasks={visibleTasks} todayIso={todayIso} actions={actions} /> : null}
        {view === 'calendar' ? <TaskCalendarView tasks={visibleTasks} today={today} actions={actions} /> : null}
      </section>

      <TaskDetailSheet
        task={selectedTask}
        todayIso={todayIso}
        onClose={() => setSelectedId(null)}
        onUpdate={actions.update}
        onDelete={handleDelete}
      />
      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        preset={formPreset}
        todayIso={todayIso}
        onSubmit={handleCreate}
      />
    </>
  )
}
