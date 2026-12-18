'use client'

import { LayoutGrid, List, RotateCcw, Search } from 'lucide-react'
import { FieldSelect } from '@/components/tasks/task-primitives'
import {
  projectSortOptions,
  projectStatusLabels,
  projectStatusOrder,
  type ProjectClientOption,
  type ProjectMemberOption,
  type ProjectSortOption,
  type ProjectView,
} from '@/lib/project-types'
import { priorityLabels, priorityOrder } from '@/lib/tasks-data'
import { cn } from '@/lib/utils'

export type ProjectFilters = {
  status: string
  priority: string
  client: string
  manager: string
  sort: ProjectSortOption
}

export const emptyProjectFilters: ProjectFilters = {
  status: 'all',
  priority: 'all',
  client: 'all',
  manager: 'all',
  sort: 'newest',
}

const views: { value: ProjectView; label: string; icon: typeof List }[] = [
  { value: 'grid', label: 'Grid', icon: LayoutGrid },
  { value: 'list', label: 'List', icon: List },
]

export function ProjectToolbar({
  view,
  onViewChange,
  query,
  onQueryChange,
  filters,
  onFiltersChange,
  clients,
  members,
  resultCount,
  totalCount,
}: {
  view: ProjectView
  onViewChange: (view: ProjectView) => void
  query: string
  onQueryChange: (q: string) => void
  filters: ProjectFilters
  onFiltersChange: (f: ProjectFilters) => void
  clients: ProjectClientOption[]
  members: ProjectMemberOption[]
  resultCount: number
  totalCount: number
}) {
  const set = <K extends keyof ProjectFilters>(key: K, value: ProjectFilters[K]) =>
    onFiltersChange({ ...filters, [key]: value })
  const isFiltered =
    filters.status !== 'all' ||
    filters.priority !== 'all' ||
    filters.client !== 'all' ||
    filters.manager !== 'all' ||
    query.trim().length > 0

  return (
    <div className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)" style={{ animationDelay: '260ms' }}>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="relative flex-1 xl:max-w-sm">
          <label htmlFor="project-search" className="sr-only">
            Search projects
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            id="project-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by name, code, manager or client…"
            className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-9 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
          />
        </div>

        <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-5">
          <FieldSelect
            ariaLabel="Filter by status"
            value={filters.status}
            onChange={(v) => set('status', v)}
            className="h-10"
            options={[{ value: 'all', label: 'All statuses' }, ...projectStatusOrder.map((s) => ({ value: s, label: projectStatusLabels[s] }))]}
          />
          <FieldSelect
            ariaLabel="Filter by priority"
            value={filters.priority}
            onChange={(v) => set('priority', v)}
            className="h-10"
            options={[{ value: 'all', label: 'All priorities' }, ...priorityOrder.map((p) => ({ value: p, label: priorityLabels[p] }))]}
          />
          <FieldSelect
            ariaLabel="Filter by client"
            value={filters.client}
            onChange={(v) => set('client', v)}
            className="h-10"
            options={[{ value: 'all', label: 'All clients' }, ...clients.map((c) => ({ value: c.id, label: c.company || c.name }))]}
          />
          <FieldSelect
            ariaLabel="Filter by project manager"
            value={filters.manager}
            onChange={(v) => set('manager', v)}
            className="h-10"
            options={[{ value: 'all', label: 'All managers' }, ...members.map((m) => ({ value: m.id, label: m.name }))]}
          />
          <FieldSelect<ProjectSortOption>
            ariaLabel="Sort projects"
            value={filters.sort}
            onChange={(v) => set('sort', v)}
            className="col-span-2 h-10 sm:col-span-1"
            options={projectSortOptions.map((o) => ({ value: o.value, label: o.label }))}
          />
        </div>

        <div role="group" aria-label="Project view" className="flex shrink-0 items-center gap-1 self-start rounded-lg bg-muted p-1 xl:self-auto">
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
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums" aria-live="polite">
          {resultCount} of {totalCount} projects
        </span>
        {isFiltered ? (
          <button
            type="button"
            onClick={() => {
              onFiltersChange({ ...emptyProjectFilters, sort: filters.sort })
              onQueryChange('')
            }}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-secondary"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Reset filters
          </button>
        ) : null}
      </div>
    </div>
  )
}
