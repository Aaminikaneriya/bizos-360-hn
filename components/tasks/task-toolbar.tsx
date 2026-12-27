'use client'

import { CalendarDays, Columns3, List, ListFilter, Search, UserRound, X } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import {
  priorityLabels,
  priorityOrder,
  statusLabels,
  statusOrder,
  type TaskPriority,
  type TaskStatus,
  type TaskView,
} from '@/lib/tasks-data'
import { FieldSelect } from './task-primitives'

export type TaskFilters = {
  onlyMine: boolean
  statuses: TaskStatus[]
  priorities: TaskPriority[]
  assignees: string[]
  projects: string[]
}

export type TaskSort = 'due' | 'priority' | 'title'

export const emptyFilters: TaskFilters = { onlyMine: false, statuses: [], priorities: [], assignees: [], projects: [] }

const views: { value: TaskView; label: string; icon: typeof List }[] = [
  { value: 'list', label: 'List', icon: List },
  { value: 'kanban', label: 'Kanban', icon: Columns3 },
  { value: 'calendar', label: 'Calendar', icon: CalendarDays },
]

function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

type ListKey = 'statuses' | 'priorities' | 'assignees' | 'projects'

function FilterGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string
  options: { value: string; label: string }[]
  selected: string[]
  onToggle: (value: string) => void
}) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="px-1 pb-1 font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
        {title}
      </legend>
      {options.map((o) => {
        const id = `filter-${title}-${o.value}`.replace(/\s+/g, '-').toLowerCase()
        return (
          <label
            key={o.value}
            htmlFor={id}
            className="flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1.5 text-sm text-foreground hover:bg-muted"
          >
            <Checkbox id={id} checked={selected.includes(o.value)} onCheckedChange={() => onToggle(o.value)} />
            {o.label}
          </label>
        )
      })}
    </fieldset>
  )
}

export function TaskToolbar({
  view,
  onViewChange,
  query,
  onQueryChange,
  filters,
  onFiltersChange,
  sort,
  onSortChange,
  resultCount,
  totalCount,
  members,
  projects,
}: {
  view: TaskView
  onViewChange: (view: TaskView) => void
  query: string
  onQueryChange: (q: string) => void
  filters: TaskFilters
  onFiltersChange: (f: TaskFilters) => void
  sort: TaskSort
  onSortChange: (s: TaskSort) => void
  resultCount: number
  totalCount: number
  members: { id: string; name: string }[]
  projects: string[]
}) {
  const activeCount = filters.statuses.length + filters.priorities.length + filters.assignees.length + filters.projects.length

  const toggleIn = (key: ListKey, value: string) =>
    onFiltersChange({ ...filters, [key]: toggle(filters[key] as string[], value) })

  const chips: { key: ListKey; value: string; label: string }[] = [
    ...filters.statuses.map((v) => ({ key: 'statuses' as const, value: v, label: statusLabels[v] })),
    ...filters.priorities.map((v) => ({ key: 'priorities' as const, value: v, label: priorityLabels[v] })),
    ...filters.assignees.map((v) => ({ key: 'assignees' as const, value: v, label: members.find((m) => m.id === v)?.name ?? v })),
    ...filters.projects.map((v) => ({ key: 'projects' as const, value: v, label: v })),
  ]

  return (
    <div className="flex flex-col gap-3 border-b border-border px-4 py-4 md:px-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div role="group" aria-label="Task view" className="flex shrink-0 items-center gap-1 self-start rounded-lg bg-muted p-1">
          {views.map((v) => {
            const Icon = v.icon
            const active = view === v.value
            return (
              <button
                key={v.value}
                type="button"
                aria-pressed={active}
                onClick={() => onViewChange(v.value)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2',
                  active ? 'bg-card text-primary shadow-(--shadow-card)' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {v.label}
              </button>
            )
          })}
        </div>

        <div className="relative flex-1 xl:max-w-sm">
          <label htmlFor="task-search" className="sr-only">
            Search tasks
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            id="task-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by title, key, project, tag…"
            className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-9 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
          <button
            type="button"
            aria-pressed={filters.onlyMine}
            onClick={() => onFiltersChange({ ...filters, onlyMine: !filters.onlyMine })}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
              filters.onlyMine
                ? 'border-primary/30 bg-secondary text-primary'
                : 'border-border bg-card text-foreground hover:border-primary/30 hover:bg-secondary/50',
            )}
          >
            <UserRound className="size-4" aria-hidden="true" />
            My tasks
          </button>

          <Popover>
            <PopoverTrigger
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                activeCount
                  ? 'border-primary/30 bg-secondary text-primary'
                  : 'border-border bg-card text-foreground hover:border-primary/30 hover:bg-secondary/50',
              )}
            >
              <ListFilter className="size-4" aria-hidden="true" />
              Filters
              {activeCount ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 font-mono text-[11px] text-primary-foreground tabular-nums">
                  {activeCount}
                </span>
              ) : null}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[min(92vw,520px)] gap-0 rounded-xl p-0">
              <div className="grid max-h-[60vh] grid-cols-2 gap-x-4 gap-y-5 overflow-y-auto p-4">
                <FilterGroup
                  title="Status"
                  options={statusOrder.map((s) => ({ value: s, label: statusLabels[s] }))}
                  selected={filters.statuses}
                  onToggle={(v) => toggleIn('statuses', v)}
                />
                <FilterGroup
                  title="Priority"
                  options={priorityOrder.map((p) => ({ value: p, label: priorityLabels[p] }))}
                  selected={filters.priorities}
                  onToggle={(v) => toggleIn('priorities', v)}
                />
                <FilterGroup
                  title="Assignee"
                  options={members.map((m) => ({ value: m.id, label: m.name }))}
                  selected={filters.assignees}
                  onToggle={(v) => toggleIn('assignees', v)}
                />
                <FilterGroup
                  title="Project"
                  options={projects.map((p) => ({ value: p, label: p }))}
                  selected={filters.projects}
                  onToggle={(v) => toggleIn('projects', v)}
                />
              </div>
              <div className="flex items-center justify-between border-t border-border px-4 py-3">
                <span className="text-xs text-muted-foreground">{activeCount} selected</span>
                <button
                  type="button"
                  disabled={!activeCount}
                  onClick={() => onFiltersChange({ ...emptyFilters, onlyMine: filters.onlyMine })}
                  className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-secondary disabled:opacity-40"
                >
                  Clear filters
                </button>
              </div>
            </PopoverContent>
          </Popover>

          {view === 'list' ? (
            <div className="w-40">
              <FieldSelect<TaskSort>
                ariaLabel="Sort tasks"
                value={sort}
                onChange={onSortChange}
                className="h-10"
                options={[
                  { value: 'due', label: 'Sort: Due date' },
                  { value: 'priority', label: 'Sort: Priority' },
                  { value: 'title', label: 'Sort: Title' },
                ]}
              />
            </div>
          ) : null}
        </div>
      </div>

      {chips.length || resultCount !== totalCount ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums" aria-live="polite">
            {resultCount} of {totalCount} tasks
          </span>
          {chips.map((c) => (
            <button
              key={`${c.key}-${c.value}`}
              type="button"
              onClick={() => toggleIn(c.key, c.value)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background py-0.5 pr-1.5 pl-2.5 text-xs font-medium text-foreground transition-colors hover:border-primary/30 hover:bg-secondary/60"
            >
              {c.label}
              <X className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span className="sr-only">Remove filter</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
