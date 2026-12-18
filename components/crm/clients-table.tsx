'use client'

import { Building2, ChevronLeft, ChevronRight, Mail, Phone, SearchX } from 'lucide-react'
import { relativeDay, type CrmClient } from '@/lib/crm-types'
import { cn } from '@/lib/utils'
import { ClientActionsMenu, type ClientAction } from './client-actions-menu'
import { ClientAvatar, StatusBadge } from './status-badge'

type ClientsTableProps = {
  clients: CrmClient[]
  loading?: boolean
  highlightId: string | null
  canEdit: boolean
  canDelete: boolean
  page: number
  totalPages: number
  totalFiltered: number
  onPageChange: (nextPage: number) => void
  onOpen: (client: CrmClient) => void
  onAction: (client: CrmClient, action: ClientAction) => void
  onReset: () => void
}

const headers = ['Client', 'Company', 'Contact', 'Type', 'Status', 'Manager', 'Last contact']

function ManagerChip({ client }: { client: CrmClient }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-gold-soft text-[10px] font-semibold text-gold-foreground"
      >
        {client.managerInitials || 'TM'}
      </span>
      <span className="truncate text-sm text-foreground">{client.managerName || 'Unassigned'}</span>
    </span>
  )
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <SearchX className="size-5" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-foreground">No clients match your filters</p>
        <p className="text-sm text-muted-foreground">Try a different search term or clear the filters.</p>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="mt-1 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-primary hover:bg-secondary"
      >
        Clear filters
      </button>
    </div>
  )
}

export function ClientsTable({
  clients,
  loading = false,
  highlightId,
  canEdit,
  canDelete,
  page,
  totalPages,
  totalFiltered,
  onPageChange,
  onOpen,
  onAction,
  onReset,
}: ClientsTableProps) {
  return (
    <section
      aria-label="Clients"
      className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)"
      style={{ animationDelay: '280ms' }}
    >
      {loading ? (
        <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading workspace clients…</div>
      ) : clients.length === 0 ? (
        <EmptyState onReset={onReset} />
      ) : (
        <>
          <div className="scrollbar-thin hidden overflow-x-auto xl:block">
            <table className="w-full min-w-[1000px] table-fixed text-left">
              <colgroup>
                <col className="w-[20%]" />
                <col className="w-[14%]" />
                <col className="w-[20%]" />
                <col className="w-[9%]" />
                <col className="w-[12%]" />
                <col className="w-[14%]" />
                <col className="w-[10%]" />
                <col className="w-14" />
              </colgroup>
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  {headers.map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className="px-4 py-3 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase first:pl-5"
                    >
                      {h}
                    </th>
                  ))}
                  <th scope="col" className="py-3 pr-4">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr
                    key={client.id}
                    onClick={() => onOpen(client)}
                    className={cn(
                      'group cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-secondary/40',
                      highlightId === client.id && 'bg-gold-soft/60',
                    )}
                  >
                    <td className="py-3.5 pr-4 pl-5">
                      <div className="flex items-center gap-3">
                        <ClientAvatar name={client.name} />
                        <div className="flex min-w-0 flex-col">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onOpen(client)
                            }}
                            className="truncate text-left text-sm font-semibold text-foreground transition-colors group-hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2"
                          >
                            {client.name}
                          </button>
                          <span className="font-mono text-[11px] text-muted-foreground">{client.code}</span>
                        </div>
                      </div>
                    </td>
                    <td className="truncate px-4 py-3.5 text-sm text-foreground">{client.company}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate text-sm text-foreground">{client.email}</span>
                        <span className="truncate text-xs text-muted-foreground tabular-nums">{client.phone || '—'}</span>
                      </div>
                    </td>
                    <td className="truncate px-4 py-3.5 text-sm text-muted-foreground">{client.type}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge status={client.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <ManagerChip client={client} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-muted-foreground">
                      {relativeDay(client.lastContact)}
                    </td>
                    <td className="py-3.5 pr-4 text-right">
                      <ClientActionsMenu
                        client={client}
                        canEdit={canEdit}
                        canDelete={canDelete}
                        onAction={(a) => onAction(client, a)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-border xl:hidden">
            {clients.map((client) => (
              <li
                key={client.id}
                className={cn('flex gap-3 p-4 transition-colors', highlightId === client.id && 'bg-gold-soft/60')}
              >
                <ClientAvatar name={client.name} />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpen(client)}
                      className="flex min-w-0 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      <span className="truncate text-sm font-semibold text-foreground">{client.name}</span>
                      <span className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                        <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
                        {client.company} · {client.type}
                      </span>
                    </button>
                    <ClientActionsMenu
                      client={client}
                      canEdit={canEdit}
                      canDelete={canDelete}
                      onAction={(a) => onAction(client, a)}
                    />
                  </div>
                  <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:gap-4">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{client.email}</span>
                    </span>
                    <span className="flex items-center gap-1.5 tabular-nums">
                      <Phone className="size-3.5 shrink-0" aria-hidden="true" />
                      {client.phone || '—'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={client.status} />
                    <span className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{client.managerName || 'Unassigned'}</span>
                      <span className="font-mono">{relativeDay(client.lastContact)}</span>
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {totalPages > 1 ? (
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3 text-xs text-muted-foreground">
              <span>
                Page <strong className="text-foreground tabular-nums">{page}</strong> of{' '}
                <strong className="text-foreground tabular-nums">{totalPages}</strong> ·{' '}
                <span className="tabular-nums">{totalFiltered}</span> matching clients
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-45"
                >
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => onPageChange(page + 1)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-45"
                >
                  Next
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </footer>
          ) : null}
        </>
      )}
    </section>
  )
}
