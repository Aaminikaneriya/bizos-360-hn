'use client'

import { Download, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { formatMoney, invoiceStatusLabels, type InvoiceRecord } from '@/lib/invoices-data'
import { cn } from '@/lib/utils'

type PublicPayload = {
  invoice: InvoiceRecord
  sender: {
    name: string
    address: string
    email: string
    taxId: string
  }
}

export default function PublicInvoicePage() {
  const params = useParams<{ token: string }>()
  const token = params?.token || ''
  const [data, setData] = useState<PublicPayload | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) return
    let active = true
    fetch(`/api/invoices/public/${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return
        if (!json.ok) {
          setError(json.error || 'Invoice not found.')
        } else {
          setData(json.data)
        }
      })
      .catch(() => {
        if (active) setError('Unable to load invoice.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <div className="h-96 w-full max-w-3xl animate-pulse rounded-2xl border border-border bg-card" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <div className="max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-(--shadow-card)">
          <p className="font-mono text-xs tracking-[0.14em] text-primary uppercase">BizOS 360 Billing</p>
          <h1 className="mt-2 text-xl font-bold text-foreground">Invoice Unavailable</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error || 'This invoice share link is invalid or has been revoked.'}</p>
        </div>
      </div>
    )
  }

  const { invoice, sender } = data

  return (
    <div className="min-h-dvh bg-background px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <p className="font-mono text-xs font-semibold tracking-[0.14em] text-primary uppercase">BizOS 360 · Client Invoice</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
            >
              <Printer className="size-3.5" aria-hidden="true" />
              Print
            </button>
            <a
              href={`/api/invoices/${invoice.id}/pdf?token=${encodeURIComponent(token)}`}
              download={`${invoice.number}.pdf`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Download PDF
            </a>
          </div>
        </div>

        <article className="rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-10">
          <header className="flex flex-col justify-between gap-6 border-b border-border pb-6 sm:flex-row sm:items-start">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">From</p>
              <h1 className="mt-1 text-2xl font-bold text-foreground">{sender.name}</h1>
              {sender.address ? <p className="mt-1 text-xs text-muted-foreground">{sender.address}</p> : null}
              {sender.email ? <p className="text-xs text-muted-foreground">{sender.email}</p> : null}
              {sender.taxId ? <p className="mt-1 font-mono text-[11px] text-muted-foreground">Tax ID: {sender.taxId}</p> : null}
            </div>

            <div className="sm:text-right">
              <p className="font-mono text-lg font-bold text-foreground">{invoice.number}</p>
              <span
                className={cn(
                  'mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold',
                  invoice.status === 'paid'
                    ? 'bg-secondary text-primary'
                    : invoice.status === 'overdue'
                      ? 'bg-destructive/10 text-destructive'
                      : 'bg-gold-soft text-gold-foreground',
                )}
              >
                {invoiceStatusLabels[invoice.status]}
              </span>
              <p className="mt-2 font-mono text-xs text-muted-foreground">Issued: {invoice.issueDate}</p>
              <p className="font-mono text-xs text-muted-foreground">
                Due: {invoice.dueDate} ({invoice.paymentTerms || 'Net 14'})
              </p>
            </div>
          </header>

          <section className="py-6">
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Bill To</p>
            <p className="mt-1 text-base font-semibold text-foreground">{invoice.clientCompany}</p>
            <p className="text-sm text-muted-foreground">
              {invoice.clientContact ? `${invoice.clientContact} · ` : ''}
              {invoice.clientEmail}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Project: {invoice.project}</p>
          </section>

          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[500px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 text-right font-semibold">Qty</th>
                  <th className="px-4 py-3 text-right font-semibold">Unit</th>
                  <th className="px-4 py-3 text-right font-semibold">Tax</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoice.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium text-foreground">{item.description}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{item.quantity}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatMoney(item.unitPrice, invoice.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground">
                      {item.taxRate || 0}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatMoney(item.quantity * item.unitPrice, invoice.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 ml-auto flex max-w-xs flex-col gap-1.5 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatMoney(invoice.subtotal || 0, invoice.currency)}</span>
            </div>
            {(invoice.discountAmount || 0) > 0 ? (
              <div className="flex justify-between text-muted-foreground">
                <span>Discount</span>
                <span className="font-mono tabular-nums">-{formatMoney(invoice.discountAmount || 0, invoice.currency)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-muted-foreground">
              <span>Tax</span>
              <span className="font-mono tabular-nums">{formatMoney(invoice.taxAmount || 0, invoice.currency)}</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-border pt-2 font-semibold text-foreground">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatMoney(invoice.total || 0, invoice.currency)}</span>
            </div>
            {(invoice.amountPaid || 0) > 0 ? (
              <div className="flex justify-between text-primary">
                <span>Paid</span>
                <span className="font-mono tabular-nums">-{formatMoney(invoice.amountPaid || 0, invoice.currency)}</span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-primary">
              <span>Balance Due</span>
              <span className="font-mono tabular-nums">{formatMoney(invoice.balanceDue ?? invoice.total ?? 0, invoice.currency)}</span>
            </div>
          </div>

          {invoice.payments && invoice.payments.length > 0 ? (
            <section className="mt-8 border-t border-border pt-6">
              <h2 className="font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Payment History
              </h2>
              <ul className="mt-3 flex flex-col gap-2">
                {invoice.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between rounded-lg border border-border bg-background px-3.5 py-2 text-xs">
                    <span className="text-foreground">
                      {p.date} · {p.method}
                      {p.reference ? ` · Ref: ${p.reference}` : ''}
                    </span>
                    <span className="font-mono font-semibold text-primary">{formatMoney(p.amount, invoice.currency)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {invoice.notes ? (
            <section className="mt-8 rounded-xl border border-border bg-background p-4 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Payment Instructions / Notes</p>
              <p className="mt-1 leading-relaxed">{invoice.notes}</p>
            </section>
          ) : null}
        </article>
      </div>
    </div>
  )
}
