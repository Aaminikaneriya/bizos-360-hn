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
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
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
import {
  formatMoney,
  invoiceStatusLabels,
  invoiceStatuses,
  type InvoicePaymentMethod,
  type InvoiceStatus,
  type InvoiceSummaryPayload,
} from '@/lib/invoices-data'
import { cn } from '@/lib/utils'
import { InvoiceDetailSheet, type ApiInvoice } from './invoice-detail-sheet'
import { InvoiceFormDialog, type InvoiceClientOption, type InvoiceDraft } from './invoice-form-dialog'

const statusStyles: Record<InvoiceStatus, { badge: string; dot: string }> = {
  paid: { badge: 'bg-secondary text-primary', dot: 'bg-primary' },
  partially_paid: { badge: 'bg-gold-soft text-gold-foreground', dot: 'bg-gold' },
  sent: { badge: 'bg-secondary/70 text-primary', dot: 'bg-primary' },
  pending: { badge: 'bg-gold-soft text-gold-foreground', dot: 'bg-gold' },
  overdue: { badge: 'bg-destructive/10 text-destructive', dot: 'bg-destructive' },
  draft: { badge: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
  cancelled: { badge: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
}

function toCsv(rows: ApiInvoice[]) {
  const header = ['Invoice', 'Client', 'Project', 'Issue Date', 'Due Date', 'Status', 'Currency', 'Total', 'Paid', 'Balance Due']
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  return [
    header.join(','),
    ...rows.map((r) =>
      [
        r.number,
        r.clientCompany,
        r.project,
        r.issueDate,
        r.dueDate,
        invoiceStatusLabels[r.status],
        r.currency,
        String(r.total ?? 0),
        String(r.amountPaid ?? 0),
        String(r.balanceDue ?? r.total ?? 0),
      ]
        .map(esc)
        .join(','),
    ),
  ].join('\n')
}

export function InvoicesWorkspace() {
  const session = useSession()
  const [invoices, setInvoices] = useState<ApiInvoice[]>([])
  const [summaryData, setSummaryData] = useState<InvoiceSummaryPayload | null>(null)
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

  const refreshSummary = useCallback(async () => {
    try {
      const sum = await apiFetch<InvoiceSummaryPayload>('/api/invoices/summary')
      setSummaryData(sum)
    } catch {
      // ignore summary refresh error
    }
  }, [])

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let active = true
    Promise.all([
      apiFetch<{ invoices: ApiInvoice[] }>('/api/invoices'),
      apiFetch<InvoiceSummaryPayload>('/api/invoices/summary'),
      apiFetch<{ clients: InvoiceClientOption[] }>('/api/clients'),
      apiFetch<{ projects: { name: string }[] }>('/api/projects'),
    ])
      .then(([invRes, sumRes, clRes, prRes]) => {
        if (!active) return
        setInvoices(invRes.invoices)
        setSummaryData(sumRes)
        setClients(clRes.clients)
        setProjects(prRes.projects.map((p) => p.name))
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, session.workspace?.id])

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
      if (sort === 'amount') return (b.total ?? 0) - (a.total ?? 0)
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
    void refreshSummary()
  }

  async function handleRecordPayment(
    id: string,
    payload: { amount: number; date: string; method: InvoicePaymentMethod; reference: string; notes: string },
  ) {
    const res = await apiFetch<{ invoice: ApiInvoice }>(`/api/invoices/${id}/payments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    setInvoices((prev) => prev.map((inv) => (inv.id === id ? res.invoice : inv)))
    notify(`Payment recorded & synced to Finance for ${res.invoice.number}`)
    void refreshSummary()
  }

  async function handleReversePayment(invoiceId: string, paymentId: string) {
    try {
      const res = await apiFetch<{ invoice: ApiInvoice }>(
        `/api/invoices/${invoiceId}/payments?paymentId=${encodeURIComponent(paymentId)}`,
        { method: 'DELETE' },
      )
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? res.invoice : inv)))
      notify('Payment reversed & removed from Finance')
      void refreshSummary()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to reverse payment')
    }
  }

  async function handleAction(id: string, action: 'mark_paid' | 'send_reminder' | 'mark_sent' | 'cancel') {
    try {
      const res = await apiFetch<{ invoice: ApiInvoice }>(`/api/invoices/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      })
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? res.invoice : inv)))
      notify(
        action === 'mark_paid'
          ? `Full payment recorded for ${res.invoice.number}`
          : action === 'send_reminder'
            ? `Reminder logged for ${res.invoice.clientCompany}`
            : action === 'mark_sent'
              ? `${res.invoice.number} marked as sent`
              : `${res.invoice.number} cancelled`,
      )
      void refreshSummary()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update invoice')
    }
  }

  async function handleShareLink(id: string, action: 'generate' | 'revoke') {
    try {
      const res = await apiFetch<{ shareToken: string; shareUrl: string }>(`/api/invoices/${id}/share`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      })
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? { ...inv, shareToken: res.shareToken || undefined } : inv)))
      notify(action === 'generate' ? 'Client share link ready & copied' : 'Share link revoked')
      return res.shareUrl || `${window.location.origin}/invoice/${res.shareToken}`
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update share link')
      return ''
    }
  }

  async function deleteInvoice(id: string) {
    try {
      const target = invoices.find((i) => i.id === id)
      await apiFetch(`/api/invoices/${id}`, { method: 'DELETE' })
      setInvoices((prev) => prev.filter((inv) => inv.id !== id))
      setSelectedId(null)
      if (target) notify(`${target.number} deleted`)
      void refreshSummary()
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

  const sum = summaryData?.summary

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Finance &amp; Billing</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Invoices &amp; Payments
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Manage invoices, partial payments, client share links, PDF downloads and automatic Finance revenue sync.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-(--shadow-card) hover:bg-secondary/50"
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
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) hover:bg-primary/90"
            >
              <Plus className="size-4" aria-hidden="true" />
              New invoice
            </button>
          ) : null}
        </div>
      </section>

      <section aria-label="Billing summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total Invoiced', value: formatMoney(sum?.totalInvoiced ?? 0), hint: `${sum?.collectionRate ?? 0}% collection rate`, icon: ReceiptText, tone: 'bg-secondary text-primary' },
          { label: 'Total Paid', value: formatMoney(sum?.totalPaid ?? 0), hint: `${sum?.paidCount ?? 0} settled · ${sum?.partiallyPaidCount ?? 0} partial`, icon: CheckCircle2, tone: 'bg-secondary text-primary' },
          { label: 'Pending Balance', value: formatMoney(sum?.pendingAmount ?? 0), hint: `${sum?.draftCount ?? 0} drafts excluded`, icon: Clock3, tone: 'bg-gold-soft text-gold-foreground' },
          { label: 'Overdue', value: formatMoney(sum?.overdueAmount ?? 0), hint: `${sum?.overdueCount ?? 0} past due date`, icon: AlertTriangle, tone: 'bg-destructive/10 text-destructive' },
        ].map((card) => {
          const Icon = card.icon
          return (
            <article key={card.label} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
              <span className={cn('flex size-10 items-center justify-center rounded-xl', card.tone)}>
                <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <h3 className="text-sm font-medium text-muted-foreground">{card.label}</h3>
                <p className="text-[26px] leading-tight font-semibold tracking-tight text-foreground tabular-nums">{loading ? '—' : card.value}</p>
                <p className="text-xs text-muted-foreground">{card.hint}</p>
              </div>
            </article>
          )
        })}
      </section>

      {/* Monthly Revenue & Recent Payments */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) xl:col-span-2">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-foreground">Monthly Revenue ({summaryData?.year ?? new Date().getUTCFullYear()})</h3>
            <p className="text-xs text-muted-foreground">Billed vs collected revenue from live MongoDB invoices &amp; payments</p>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summaryData?.monthlyRevenue ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EDE9" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#737D76' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#737D76' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => formatMoney(Number(val ?? 0))} />
                <Bar dataKey="billed" name="Billed" fill="#C6A66B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected" fill="#236B50" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <h3 className="text-sm font-semibold text-foreground">Recent Payment Activity</h3>
          <p className="text-xs text-muted-foreground">Synced directly with Finance</p>
          {!summaryData?.recentPayments.length ? (
            <p className="py-10 text-center text-xs text-muted-foreground">No recorded payments yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2.5">
              {summaryData.recentPayments.slice(0, 5).map((p) => (
                <li
                  key={p.id}
                  onClick={() => setSelectedId(p.invoiceId)}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs hover:bg-secondary/40"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{p.clientCompany}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {p.invoiceNumber} · {p.date}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono font-semibold text-primary">
                    {formatMoney(p.amount, p.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Filters & Search */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by invoice #, client or project…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-9 pl-10 text-sm text-foreground"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-muted-foreground">
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <Select value={sort} onValueChange={(v) => v && setSort(v as typeof sort)}>
            <SelectTrigger className="h-10! w-full bg-card sm:w-48">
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
                onClick={() => setStatusFilter(st)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium',
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                {st !== 'all' && !active ? <span className={cn('size-1.5 rounded-full', statusStyles[st].dot)} /> : null}
                {st === 'all' ? 'All' : invoiceStatusLabels[st]}
                <span className="font-mono text-[10px]">{count}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Invoices Table */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="h-52 animate-pulse bg-muted/40" />
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
            <ReceiptText className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">No invoices match your filter</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  <th className="py-3 pr-4 pl-5">Invoice</th>
                  <th className="px-4 py-3">Client &amp; Project</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Paid / Total</th>
                  <th className="py-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((inv) => {
                  const style = statusStyles[inv.status]
                  return (
                    <tr key={inv.id} onClick={() => setSelectedId(inv.id)} className="cursor-pointer hover:bg-secondary/40">
                      <td className="py-3.5 pr-4 pl-5 font-mono text-xs font-semibold text-foreground">{inv.number}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-foreground">{inv.clientCompany}</p>
                        <p className="text-xs text-muted-foreground">{inv.project}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">{inv.dueDate}</td>
                      <td className="px-4 py-3.5">
                        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', style.badge)}>
                          <span className={cn('size-1.5 rounded-full', style.dot)} aria-hidden="true" />
                          {invoiceStatusLabels[inv.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                        <span className="text-primary">{formatMoney(inv.amountPaid ?? 0, inv.currency)}</span>
                        <span className="text-muted-foreground"> / {formatMoney(inv.total ?? 0, inv.currency)}</span>
                      </td>
                      <td className="py-3.5 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger aria-label={`Actions for ${inv.number}`} className="inline-flex size-8 items-center justify-center rounded-lg hover:bg-muted">
                            <MoreHorizontal className="size-4" aria-hidden="true" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 rounded-xl p-1.5">
                            <DropdownMenuItem onClick={() => setSelectedId(inv.id)}>View &amp; record payment</DropdownMenuItem>
                            <DropdownMenuItem render={<a href={`/api/invoices/${inv.id}/pdf`} download={`${inv.number}.pdf`} />}>
                              <Download aria-hidden="true" />
                              Download PDF
                            </DropdownMenuItem>
                            {canManage && inv.status !== 'paid' && inv.status !== 'cancelled' ? (
                              <DropdownMenuItem onClick={() => handleAction(inv.id, 'mark_paid')}>
                                <CheckCircle2 aria-hidden="true" />
                                Mark paid in full
                              </DropdownMenuItem>
                            ) : null}
                            {canManage && ['sent', 'pending', 'overdue', 'partially_paid'].includes(inv.status) ? (
                              <DropdownMenuItem onClick={() => handleAction(inv.id, 'send_reminder')}>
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
        onRecordPayment={handleRecordPayment}
        onReversePayment={handleReversePayment}
        onAction={handleAction}
        onShareLink={handleShareLink}
        onDelete={deleteInvoice}
      />
      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
