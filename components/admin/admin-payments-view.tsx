'use client'

import { FileText, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminShell } from '@/components/admin/admin-shell'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { AdminPayment, PaymentStatus } from '@/lib/admin-data'
import { apiFetch } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const payStatusBadge: Record<PaymentStatus, string> = {
  succeeded: 'bg-secondary text-primary',
  pending: 'bg-gold-soft text-gold-foreground',
  failed: 'bg-destructive/10 text-destructive',
}

export function AdminPaymentsView() {
  const [payments, setPayments] = useState<AdminPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all')
  const [invoicePayment, setInvoicePayment] = useState<AdminPayment | null>(null)

  useEffect(() => {
    let active = true
    apiFetch<{ payments: AdminPayment[] }>('/api/admin/payments')
      .then((res) => {
        if (active) setPayments(res.payments)
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (!q) return true
      return `${p.reference} ${p.workspaceName} ${p.customerEmail} ${p.planName} ${p.invoiceNumber ?? ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [payments, query, statusFilter])

  return (
    <AdminShell
      title="Payments & Billing History"
      subtitle="Audit transaction references, payment currencies, settlement states and generated invoices."
    >
      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card) sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference, workspace, email or invoice number…"
            className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'succeeded', 'pending', 'failed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium capitalize',
                statusFilter === st
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              {st}
            </button>
          ))}
        </div>
      </section>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading payment ledger…</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">
            {payments.length === 0 ? 'No Stripe checkout payments recorded yet.' : 'No payments match your filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Reference</th>
                  <th className="px-4 py-3.5 font-semibold">Workspace &amp; Customer</th>
                  <th className="px-4 py-3.5 font-semibold">Plan</th>
                  <th className="px-4 py-3.5 font-semibold">Amount</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-4 py-3.5 font-semibold">Timestamp</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((pay) => (
                  <tr key={pay.id} className="hover:bg-muted/25">
                    <td className="px-5 py-3.5">
                      <p className="font-mono text-xs font-semibold text-foreground">{pay.reference}</p>
                      <p className="text-[11px] text-muted-foreground">{pay.method}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-foreground">{pay.workspaceName}</p>
                      <p className="text-xs text-muted-foreground">{pay.customerEmail}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-foreground">{pay.planName}</td>
                    <td className="px-4 py-3.5 font-mono font-semibold text-foreground tabular-nums">
                      {pay.currency} {pay.amount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize', payStatusBadge[pay.status])}>
                        {pay.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">{pay.paidAt}</td>
                    <td className="px-5 py-3.5 text-right">
                      {pay.invoiceNumber ? (
                        <button
                          type="button"
                          onClick={() => setInvoicePayment(pay)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-primary hover:bg-secondary"
                        >
                          <FileText className="size-3.5" />
                          {pay.invoiceNumber}
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">Unavailable</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={Boolean(invoicePayment)} onOpenChange={(open) => !open && setInvoicePayment(null)}>
        <DialogContent className="flex flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-lg">
          {invoicePayment ? (
            <>
              <DialogHeader className="border-b border-border px-6 pt-6 pb-4">
                <DialogTitle className="text-lg font-semibold">Invoice {invoicePayment.invoiceNumber}</DialogTitle>
                <DialogDescription className="font-mono text-xs">
                  Reference {invoicePayment.reference} · {invoicePayment.paidAt}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4 px-6 py-5 text-sm">
                <div className="flex items-start justify-between rounded-xl border border-border bg-background p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Billed To</p>
                    <p className="font-semibold text-foreground">{invoicePayment.workspaceName}</p>
                    <p className="text-xs text-muted-foreground">{invoicePayment.customerEmail}</p>
                  </div>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold capitalize text-primary">
                    {invoicePayment.status}
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Description</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(invoicePayment.invoiceItems ?? []).map((item) => (
                        <tr key={item.description}>
                          <td className="px-4 py-3 text-foreground">{item.description}</td>
                          <td className="px-3 py-3 text-right font-mono">{item.qty}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold">
                            {invoicePayment.currency} {(item.qty * item.unitPrice).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3">
                  <span className="text-xs font-medium text-muted-foreground">Total Paid ({invoicePayment.method})</span>
                  <span className="font-mono text-base font-bold text-foreground">
                    {invoicePayment.currency} {invoicePayment.amount.toLocaleString()}
                  </span>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </AdminShell>
  )
}
