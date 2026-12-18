'use client'

import { ArrowDownUp, Search, SlidersHorizontal, X } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { clientTypes, leadStatuses, sortOptions, type SortOption } from '@/lib/crm-types'
import { cn } from '@/lib/utils'
import { StatusDot } from './status-badge'

export type Filters = {
  query: string
  status: string
  type: string
  sort: SortOption
}

export const defaultFilters: Filters = { query: '', status: 'all', type: 'all', sort: 'newest' }

type ClientFiltersProps = {
  filters: Filters
  onChange: (next: Filters) => void
  statusCounts: Record<string, number>
  resultCount: number
  totalCount: number
}

const statusItems = { all: 'All statuses', ...Object.fromEntries(leadStatuses.map((s) => [s, s])) }
const typeItems = { all: 'All client types', ...Object.fromEntries(clientTypes.map((t) => [t, t])) }
const sortItems = Object.fromEntries(sortOptions.map((o) => [o.value, o.label]))

const triggerClass =
  'h-10! w-full rounded-lg border-border bg-card px-3 text-sm shadow-(--shadow-card) transition-colors hover:border-primary/30 sm:w-auto sm:min-w-44'

export function ClientFilters({ filters, onChange, statusCounts, resultCount, totalCount }: ClientFiltersProps) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value })
  const isFiltered = filters.query !== '' || filters.status !== 'all' || filters.type !== 'all'

  return (
    <section aria-label="Search and filters" className="reveal flex flex-col gap-4" style={{ animationDelay: '220ms' }}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <label htmlFor="client-search" className="sr-only">
            Search by client name, email or company
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="client-search"
            type="search"
            value={filters.query}
            onChange={(e) => set('query', e.target.value)}
            placeholder="Search by name, email, company or code…"
            className="h-10 w-full rounded-lg border border-border bg-card pr-10 pl-10 text-sm text-foreground shadow-(--shadow-card) transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.query ? (
            <button
              type="button"
              onClick={() => set('query', '')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Select items={statusItems} value={filters.status} onValueChange={(v) => set('status', (v as string) ?? 'all')}>
            <SelectTrigger aria-label="Filter by status" className={triggerClass}>
              <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden="true" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {leadStatuses.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select items={typeItems} value={filters.type} onValueChange={(v) => set('type', (v as string) ?? 'all')}>
            <SelectTrigger aria-label="Filter by client type" className={triggerClass}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All client types</SelectItem>
              {clientTypes.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select items={sortItems} value={filters.sort} onValueChange={(v) => set('sort', (v as SortOption) ?? 'newest')}>
            <SelectTrigger aria-label="Sort clients" className={triggerClass}>
              <ArrowDownUp className="size-4 text-muted-foreground" aria-hidden="true" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Quick status filter" className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {(['all', ...leadStatuses] as const).map((s) => {
            const active = filters.status === s
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => set('status', s)}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-all',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground',
                )}
              >
                {s !== 'all' && !active ? <StatusDot status={s} /> : null}
                {s === 'all' ? 'All' : s}
                <span
                  className={cn(
                    'font-mono text-[10px] tabular-nums',
                    active ? 'text-primary-foreground/80' : 'text-muted-foreground',
                  )}
                >
                  {s === 'all' ? totalCount : (statusCounts[s] ?? 0)}
                </span>
              </button>
            )
          })}
        </div>
        <p aria-live="polite" className="ml-auto text-xs text-muted-foreground">
          Showing <span className="font-semibold text-foreground tabular-nums">{resultCount}</span> of{' '}
          <span className="tabular-nums">{totalCount}</span> clients
          {isFiltered ? (
            <button
              type="button"
              onClick={() => onChange({ ...defaultFilters, sort: filters.sort })}
              className="ml-2 font-medium text-primary hover:underline"
            >
              Reset filters
            </button>
          ) : null}
        </p>
      </div>
    </section>
  )
}
