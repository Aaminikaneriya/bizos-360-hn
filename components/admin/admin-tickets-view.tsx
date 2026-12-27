'use client'

import { Eye, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminShell } from '@/components/admin/admin-shell'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { SupportTicket, TicketPriority, TicketStatus } from '@/lib/admin-data'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const ticketStatuses: TicketStatus[] = ['Open', 'In Progress', 'Waiting on Customer', 'Resolved', 'Closed']
const ticketPriorities: TicketPriority[] = ['Low', 'Medium', 'High', 'Urgent']

const priorityBadge: Record<TicketPriority, string> = {
  Low: 'bg-muted text-muted-foreground',
  Medium: 'bg-secondary text-primary',
  High: 'bg-gold-soft text-gold-foreground',
  Urgent: 'bg-destructive/10 text-destructive',
}

const statusBadge: Record<TicketStatus, string> = {
  Open: 'bg-gold-soft text-gold-foreground',
  'In Progress': 'bg-secondary text-primary',
  'Waiting on Customer': 'bg-muted text-foreground',
  Resolved: 'bg-secondary text-primary',
  Closed: 'bg-muted text-muted-foreground',
}

export function AdminTicketsView() {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatus>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | TicketPriority>('all')
  const [selected, setSelected] = useState<SupportTicket | null>(null)
  const { message, notify, dismiss } = useToast()

  useEffect(() => {
    let active = true
    apiFetch<{ tickets: SupportTicket[] }>('/api/admin/tickets')
      .then((res) => {
        if (active) setTickets(res.tickets)
      })
      .catch((err) => {
        if (active) notify(err instanceof ApiClientError ? err.message : 'Unable to load support tickets.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [notify])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (!q) return true
      return `${t.ticketNumber} ${t.subject} ${t.workspaceName} ${t.requesterName} ${t.requesterEmail}`
        .toLowerCase()
        .includes(q)
    })
  }, [tickets, query, statusFilter, priorityFilter])

  async function updateStatus(id: string, nextStatus: TicketStatus) {
    try {
      const res = await apiFetch<{ ticket: { id: string; status: TicketStatus; updatedAt: string } }>(
        `/api/admin/tickets/${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
        },
      )
      setTickets((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: res.ticket.status, updatedAt: res.ticket.updatedAt } : t)),
      )
      if (selected?.id === id) {
        setSelected((prev) => (prev ? { ...prev, status: res.ticket.status, updatedAt: res.ticket.updatedAt } : null))
      }
      notify(`Ticket status updated to ${nextStatus}`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update ticket.')
    }
  }

  return (
    <AdminShell title="Support Tickets" subtitle="Triage workspace support tickets, inspect priority and update resolution states.">
      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ticket ID, subject, workspace or requester…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', ...ticketPriorities] as const).map((pr) => (
              <button
                key={pr}
                type="button"
                onClick={() => setPriorityFilter(pr)}
                className={cn(
                  'h-9 rounded-lg border px-3 text-xs font-medium transition-colors',
                  priorityFilter === pr
                    ? 'border-primary/30 bg-secondary text-primary'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {pr === 'all' ? 'All priorities' : pr}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', ...ticketStatuses] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium',
                statusFilter === st
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              {st === 'all' ? 'All statuses' : st}
            </button>
          ))}
        </div>
      </section>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading support tickets…</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">
            {tickets.length === 0 ? 'No support tickets submitted yet.' : 'No support tickets match your filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Ticket</th>
                  <th className="px-4 py-3.5 font-semibold">Workspace &amp; Requester</th>
                  <th className="px-4 py-3.5 font-semibold">Priority</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-4 py-3.5 font-semibold">Updated</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((tkt) => (
                  <tr key={tkt.id} className="hover:bg-muted/25">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-semibold text-primary">{tkt.ticketNumber}</p>
                      <p className="font-medium text-foreground">{tkt.subject}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-foreground">{tkt.workspaceName}</p>
                      <p className="text-xs text-muted-foreground">
                        {tkt.requesterName} · {tkt.category}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', priorityBadge[tkt.priority])}>
                        {tkt.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <Select value={tkt.status} onValueChange={(v) => v && updateStatus(tkt.id, v as TicketStatus)}>
                        <SelectTrigger className="h-8 w-44 bg-card text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ticketStatuses.map((st) => (
                            <SelectItem key={st} value={st} className="text-xs">
                              {st}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">{tkt.updatedAt}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(tkt)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Eye className="size-3.5" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected ? (
            <div className="flex flex-col gap-5 p-6">
              <SheetHeader className="p-0 text-left">
                <p className="font-mono text-xs font-semibold text-primary">{selected.ticketNumber}</p>
                <SheetTitle className="text-lg font-semibold">{selected.subject}</SheetTitle>
                <SheetDescription>
                  {selected.requesterName} ({selected.requesterEmail}) · {selected.workspaceName}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', priorityBadge[selected.priority])}>
                  {selected.priority} Priority
                </span>
                <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', statusBadge[selected.status])}>
                  {selected.status}
                </span>
              </div>

              <div className="rounded-xl border border-border bg-background p-4 text-sm leading-relaxed text-foreground">
                {selected.message}
              </div>

              <div className="flex flex-col gap-2 border-t border-border pt-4">
                <label className="text-xs font-semibold text-foreground">Update Ticket Status</label>
                <Select value={selected.status} onValueChange={(v) => v && updateStatus(selected.id, v as TicketStatus)}>
                  <SelectTrigger className="h-10 bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ticketStatuses.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <ToastBanner message={message} onDismiss={dismiss} />
    </AdminShell>
  )
}
