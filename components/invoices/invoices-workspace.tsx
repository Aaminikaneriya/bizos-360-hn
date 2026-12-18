'use client'

import {
  AlertTriangle,
  ArrowDownUp,
  CheckCircle2,
  Clock3,
  Download,
  MoreHorizontal,
  Plus,
  ReceiptText,
  Search,
  Send,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import { formatMoney, invoiceStatusLabels, invoiceStatuses, type InvoiceStatus } from '@/lib/invoices-data'
import { cn } from '@/lib/utils'
import { InvoiceDetailSheet, type ApiInvoice } from './invoice-detail-sheet'
import { InvoiceFormDialog, type InvoiceClientOption, type InvoiceDraft } from './invoice-form-dialog'

const statusStyles: Record<InvoiceStatus, { badge: string; dot: string }> = {
  paid: { badge: 'bg-secondary text-primary', dot: 'bg-primary' },
  pending: { badge: 'bg-gold-soft text-gold-foreground', dot: 'bg-gold' },
  overdue: { badge: 'bg-destructive/10 text-destructive', dot: 'bg-destructive' },
  draft: { badge: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
}

function getAmount(inv: ApiInvoice) {
  if (typeof inv.total === 'number') return inv.total
  const sub = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
  return Math.round(Math.max(0, sub - (inv.discountAmount ?? 0)) * (1 + inv.taxRate / 100))
}

function toCsv(rows: ApiInvoice[]) {
  const header = ['Invoice', 'Client', 'Project', 'Issue Date', 'Due Date', 'Status', 'Currency', 'Total']
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  return [
    header.join(','),
    ...rows.map((r) =>
      [r.number, r.clientCompany, r.project, r.issueDate, r.dueDate, invoiceStatusLabels[r.status], r.currency, String(getAmount(r))]
        .map(esc)
        .join(','),
    ),
  ].join('\n')
}

export function InvoicesWorkspace() {
  const session = useSession()
  const [invoices, setInvoices] = useState<ApiInvoice[]>([])
  const [clients, setClients] = useState<InvoiceClientOption[]>([])
  const [projects, setProjects] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all')
  const [sort, setSort] = useState<'newest' | 'amount' | 'due'>('newest')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<ApiInvoice | null>(null)
  const { message, notify, dismiss } = useToast()

  const canManage = ['Owner', 'Admin', 'Manager'].includes(session.membership?.role || '')
  const canDelete = ['Owner', 'Admin'].includes(session.membership?.role || '')
  const todayIso = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    setLoading(true)
    Promise.all([
      apiFetch<{ invoices: ApiInvoice[] }>('/api/invoices'),
      apiFetch<{ clients: InvoiceClientOption[] }>('/api/clients'),
      apiFetch<{ projects: { name: string }[] }>('/api/projects'),
    ])
      .then(([invRes, clRes, prRes]) => {
        setInvoices(invRes.invoices)
        setClients(clRes.clients)
        setProjects(prRes.projects.map((p) => p.name))
      })
      .catch(() => null)
      .finally(() => setLoading(false))
  }, [session.loading, session.authenticated, session.workspace?.id])

  const totals = useMemo(() => {
    const sumBy = (status: InvoiceStatus) =>
      invoices.filter((i) => i.status === status).reduce((s, inv) => s + getAmount(inv), 0)
    const paid = sumBy('paid')
    const pending = sumBy('pending')
    const overdue = sumBy('overdue')
    const billed = paid + pending + overdue
    return { paid, pending, overdue, billed, rate: billed ? Math.round((paid / billed) * 100) : 0 }
  }, [invoices])

  const counts = useMemo(
    () =>
      invoices.reduce<Record<string, number>>((acc, inv) => ({ ...acc, [inv.status]: (acc[inv.status] ?? 0) + 1 }), {}),
    [invoices],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false
      if (!q) return true
      return [inv.number, inv.clientCompany, inv.clientContact, inv.project].some((f) => f.toLowerCase().includes(q))
    })
    return [...filtered].sort((a, b) => {
      if (sort === 'amount') return getAmount(b) - getAmount(a)
      if (sort === 'due') return a.dueDate.localeCompare(b.dueDate)
      return b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number)
    })
  }, [invoices, query, statusFilter, sort])

  const selectedInvoice = invoices.find((i) => i.id === selectedId) ?? null

  async function handleSave(draft: InvoiceDraft) {
    if (editing) {
      const res = await apiFetch<{ invoice: ApiInvoice }>(`/api/invoices/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      })
      setInvoices((prev) => prev.map((inv) => (inv.id === editing.id ? res.invoice : inv)))
      notify(`${res.invoice.number} updated`)
    } else {
      const res = await apiFetch<{ invoice: ApiInvoice }>('/api/invoices', {
        method: 'POST',
        body: JSON.stringify(draft),
      })
      setInvoices((prev) => [res.invoice, ...prev])
      notify(`${res.invoice.number} created for ${res.invoice.clientCompany}`)
    }
    setEditing(null)
  }

  async function markPaid(id: string) {
    try {
      const res = await apiFetch<{ invoice: ApiInvoice }>(`/api/invoices/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'mark_paid' }),
      })
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? res.invoice : inv)))
      notify(`Payment recorded for ${res.invoice.number}`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to record payment')
    }
  }

  async function sendReminder(id: string) {
    try {
      const res = await apiFetch<{ invoice: ApiInvoice }>(`/api/invoices/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'send_reminder' }),
      })
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? res.invoice : inv)))
      notify(`Payment reminder logged for ${res.invoice.clientCompany}`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to log reminder')
    }
  }

  async function deleteInvoice(id: string) {
    try {
      const target = invoices.find((i) => i.id === id)
      await apiFetch(`/api/invoices/${id}`, { method: 'DELETE' })
      setInvoices((prev) => prev.filter((inv) => inv.id !== id))
      setSelectedId(null)
      if (target) notify(`${target.number} deleted`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to delete invoice')
    }
  }

  function exportCsv() {
    const blob = new Blob([toCsv(visible)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `bizos-invoices-${todayIso}.csv`
    link.click()
    URL.revokeObjectURL(url)
    notify(`Exported ${visible.length} invoices`)
  }

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Finance &amp; Billing</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Invoices &amp; Payments
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Track client billing, payment collections, multi-currency retainers and PDF invoices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-(--shadow-card) transition-all hover:border-primary/30 hover:bg-secondary/50"
          >
            <Download className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Export CSV
          </button>
          {canManage ? (
            <button
              type="button"
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90"
            >
              <Plus className="size-4" aria-hidden="true" />
              New invoice
            </button>
          ) : null}
        </div>
      </section>

      <section aria-label="Billing summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total Billed', value: formatMoney(totals.billed), hint: `${totals.rate}% collection rate`, icon: ReceiptText, tone: 'bg-secondary text-primary' },
          { label: 'Collected (Paid)', value: formatMoney(totals.paid), hint: `${counts.paid ?? 0} settled invoices`, icon: CheckCircle2, tone: 'bg-secondary text-primary' },
          { label: 'Pending', value: formatMoney(totals.pending), hint: `${counts.pending ?? 0} awaiting payment`, icon: Clock3, tone: 'bg-gold-soft text-gold-foreground' },
          { label: 'Overdue', value: formatMoney(totals.overdue), hint: `${counts.overdue ?? 0} past due date`, icon: AlertTriangle, tone: 'bg-destructive/10 text-destructive' },
        ].map((card, idx) => {
          const Icon = card.icon
          return (
            <article
              key={card.label}
              className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)"
              style={{ animationDelay: `${60 + idx * 50}ms` }}
            >
              <span className={cn('flex size-10 items-center justify-center rounded-xl', card.tone)}>
                <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <h3 className="text-sm font-medium text-muted-foreground">{card.label}</h3>
                <p className="text-[26px] leading-tight font-semibold tracking-tight text-foreground tabular-nums">{card.value}</p>
                <p className="text-xs text-muted-foreground">{card.hint}</p>
              </div>
            </article>
          )
        })}
      </section>

      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <label htmlFor="invoice-search" className="sr-only">
              Search invoices
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id="invoice-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by invoice #, client or project…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-9 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <Select value={sort} onValueChange={(v) => v && setSort(v as typeof sort)}>
            <SelectTrigger aria-label="Sort invoices" className="h-10! w-full bg-card sm:w-48">
              <ArrowDownUp className="size-4 text-muted-foreground" aria-hidden="true" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest issued</SelectItem>
              <SelectItem value="due">Due date</SelectItem>
              <SelectItem value="amount">Highest amount</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', ...invoiceStatuses] as const).map((st) => {
            const active = statusFilter === st
            const count = st === 'all' ? invoices.length : (counts[st] ?? 0)
            return (
              <button
                key={st}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-all',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground',
                )}
              >
                {st !== 'all' && !active ? <span className={cn('size-1.5 rounded-full', statusStyles[st].dot)} /> : null}
                {st === 'all' ? 'All' : invoiceStatusLabels[st]}
                <span className={cn('font-mono text-[10px] tabular-nums', active ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                  {count}
                </span>
              </button>
            )
          })}
          <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
            {visible.length} of {invoices.length} invoices
          </span>
        </div>
      </section>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="h-52 animate-pulse bg-muted/40" />
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
            <ReceiptText className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">No invoices match your filter</p>
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setStatusFilter('all')
              }}
              className="mt-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-primary hover:bg-secondary"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  <th className="py-3 pr-4 pl-5">Invoice</th>
                  <th className="px-4 py-3">Client &amp; Project</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="py-3 pr-4 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((inv) => {
                  const style = statusStyles[inv.status]
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => setSelectedId(inv.id)}
                      className="group cursor-pointer transition-colors hover:bg-secondary/40"
                    >
                      <td className="py-3.5 pr-4 pl-5 font-mono text-xs font-semibold text-foreground group-hover:text-primary">
                        {inv.number}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-foreground">{inv.clientCompany}</p>
                        <p className="text-xs text-muted-foreground">{inv.project}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground tabular-nums">{inv.issueDate}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground tabular-nums">{inv.dueDate}</td>
                      <td className="px-4 py-3.5">
                        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', style.badge)}>
                          <span className={cn('size-1.5 rounded-full', style.dot)} aria-hidden="true" />
                          {invoiceStatusLabels[inv.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-foreground tabular-nums">
                        {formatMoney(getAmount(inv), inv.currency)}
                      </td>
                      <td className="py-3.5 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={`Actions for ${inv.number}`}
                            className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <MoreHorizontal className="size-4" aria-hidden="true" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 rounded-xl p-1.5">
                            <DropdownMenuItem onClick={() => setSelectedId(inv.id)}>View details</DropdownMenuItem>
                            <DropdownMenuItem render={<a href={`/api/invoices/${inv.id}/pdf`} download={`${inv.number}.pdf`} />}>
                              <Download aria-hidden="true" />
                              Download PDF
                            </DropdownMenuItem>
                            {canManage ? (
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditing(inv)
                                  setFormOpen(true)
                                }}
                              >
                                Edit invoice
                              </DropdownMenuItem>
                            ) : null}
                            {canManage && inv.status !== 'paid' ? (
                              <DropdownMenuItem onClick={() => markPaid(inv.id)}>
                                <CheckCircle2 aria-hidden="true" />
                                Record payment
                              </DropdownMenuItem>
                            ) : null}
                            {canManage && (inv.status === 'pending' || inv.status === 'overdue') ? (
                              <DropdownMenuItem onClick={() => sendReminder(inv.id)}>
                                <Send aria-hidden="true" />
                                Send reminder
                              </DropdownMenuItem>
                            ) : null}
                            {canDelete ? (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem variant="destructive" onClick={() => deleteInvoice(inv.id)}>
                                  Delete invoice
                                </DropdownMenuItem>
                              </>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <InvoiceFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        todayIso={todayIso}
        editing={editing}
        clients={clients}
        projects={projects}
        onSubmit={handleSave}
      />
      <InvoiceDetailSheet
        invoice={selectedInvoice}
        canEdit={canManage}
        canDelete={canDelete}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onEdit={(inv) => {
          setSelectedId(null)
          setEditing(inv)
          setFormOpen(true)
        }}
        onMarkPaid={markPaid}
        onSendReminder={sendReminder}
        onDelete={deleteInvoice}
      />
      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
