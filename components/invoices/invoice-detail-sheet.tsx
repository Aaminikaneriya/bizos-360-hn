'use client'

import { CheckCircle2, Download, Mail, PencilLine, Printer, Send, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatMoney, invoiceStatusLabels, type InvoiceRecord, type InvoiceStatus } from '@/lib/invoices-data'
import { cn } from '@/lib/utils'

const statusBadgeStyles: Record<InvoiceStatus, string> = {
  paid: 'bg-secondary text-primary',
  pending: 'bg-gold-soft text-gold-foreground',
  overdue: 'bg-destructive/10 text-destructive',
  draft: 'bg-muted text-muted-foreground',
}

export type ApiInvoice = InvoiceRecord & {
  discountAmount?: number
  subtotal?: number
  total?: number
}

export function InvoiceDetailSheet({
  invoice,
  canEdit,
  canDelete,
  onOpenChange,
  onEdit,
  onMarkPaid,
  onSendReminder,
  onDelete,
}: {
  invoice: ApiInvoice | null
  canEdit: boolean
  canDelete: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (invoice: ApiInvoice) => void
  onMarkPaid: (id: string) => void
  onSendReminder: (id: string) => void
  onDelete: (id: string) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  const subtotal = invoice ? (invoice.subtotal ?? invoice.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0)) : 0
  const discount = invoice?.discountAmount ?? 0
  const total = invoice ? (invoice.total ?? Math.round(Math.max(0, subtotal - discount) * (1 + invoice.taxRate / 100))) : 0

  return (
    <Sheet
      open={invoice !== null}
      onOpenChange={(open) => {
        if (!open) setConfirmDelete(false)
        onOpenChange(open)
      }}
    >
      <SheetContent className="flex w-full flex-col gap-0 border-border p-0 sm:max-w-lg">
        {invoice ? (
          <>
            <SheetHeader className="gap-3 border-b border-border px-6 pt-6 pb-5">
              <div className="flex items-start justify-between gap-3 pr-8">
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-xs text-muted-foreground">{invoice.number}</span>
                  <SheetTitle className="text-xl font-semibold tracking-tight text-foreground">{invoice.clientCompany}</SheetTitle>
                  <SheetDescription className="text-sm text-muted-foreground">
                    {invoice.project} · {invoice.clientContact}
                  </SheetDescription>
                </div>
                <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', statusBadgeStyles[invoice.status])}>
                  {invoiceStatusLabels[invoice.status]}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canEdit && invoice.status !== 'paid' ? (
                  <button
                    type="button"
                    onClick={() => onMarkPaid(invoice.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    Record payment
                  </button>
                ) : null}
                {canEdit && (invoice.status === 'pending' || invoice.status === 'overdue') ? (
                  <button
                    type="button"
                    onClick={() => onSendReminder(invoice.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:border-primary/30 hover:bg-secondary/50"
                  >
                    <Send className="size-3.5 text-primary" aria-hidden="true" />
                    Send reminder
                  </button>
                ) : null}
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => onEdit(invoice)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <PencilLine className="size-3.5" aria-hidden="true" />
                    Edit
                  </button>
                ) : null}
                <a
                  href={`/api/invoices/${invoice.id}/pdf`}
                  download={`${invoice.number}.pdf`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-primary hover:bg-secondary/50"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  Download PDF
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <Printer className="size-3.5" aria-hidden="true" />
                  Print
                </button>
              </div>
            </SheetHeader>

            <div className="scrollbar-thin flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <p className="text-[11px] text-muted-foreground">Amount</p>
                  <p className="mt-1 text-base font-semibold text-foreground tabular-nums">{formatMoney(total, invoice.currency)}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <p className="text-[11px] text-muted-foreground">Issued</p>
                  <p className="mt-1 font-mono text-xs font-semibold text-foreground tabular-nums">{invoice.issueDate}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <p className="text-[11px] text-muted-foreground">{invoice.paidDate ? 'Paid on' : 'Due date'}</p>
                  <p className="mt-1 font-mono text-xs font-semibold text-foreground tabular-nums">
                    {invoice.paidDate ?? invoice.dueDate}
                  </p>
                </div>
              </div>

              <section className="flex flex-col gap-2">
                <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">Billing Contact</h3>
                <a href={`mailto:${invoice.clientEmail}`} className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
                  <Mail className="size-4" aria-hidden="true" />
                  {invoice.clientEmail}
                </a>
              </section>

              <section className="flex flex-col gap-3">
                <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">Line Items</h3>
                <div className="overflow-hidden rounded-xl border border-border">
                  <ul className="divide-y divide-border">
                    {invoice.items.map((item) => (
                      <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{item.description}</span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {item.quantity} × {formatMoney(item.unitPrice, invoice.currency)}
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          {formatMoney(item.quantity * item.unitPrice, invoice.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-col gap-1 border-t border-border bg-muted/40 px-4 py-3 text-xs">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Subtotal</span>
                      <span className="font-mono tabular-nums">{formatMoney(subtotal, invoice.currency)}</span>
                    </div>
                    {discount > 0 ? (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Discount</span>
                        <span className="font-mono tabular-nums">-{formatMoney(discount, invoice.currency)}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-muted-foreground">
                      <span>Tax ({invoice.taxRate}%)</span>
                      <span className="font-mono tabular-nums">
                        {formatMoney(Math.max(0, total - Math.max(0, subtotal - discount)), invoice.currency)}
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
                      <span>Total due</span>
                      <span className="font-mono text-primary tabular-nums">{formatMoney(total, invoice.currency)}</span>
                    </div>
                  </div>
                </div>
              </section>

              {invoice.notes ? (
                <section className="flex flex-col gap-1.5">
                  <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">Notes</h3>
                  <p className="rounded-xl border border-border bg-background p-3 text-sm leading-relaxed text-muted-foreground">
                    {invoice.notes}
                  </p>
                </section>
              ) : null}

              <section className="flex flex-col gap-2">
                <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                  Payment Timeline
                </h3>
                <ul className="flex flex-col gap-2">
                  {invoice.events.map((ev) => (
                    <li key={ev.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs">
                      <span className="font-medium text-foreground">
                        {ev.label}
                        {ev.method ? <span className="ml-1.5 text-muted-foreground">· {ev.method}</span> : null}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">{ev.date}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <footer className="flex items-center justify-between border-t border-border bg-muted/40 px-6 py-3">
              {canDelete ? (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-foreground">Delete {invoice.number}?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(invoice.id)
                        setConfirmDelete(false)
                      }}
                      className="h-8 rounded-lg bg-destructive px-3 text-xs font-semibold text-primary-foreground"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-8 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Delete invoice
                  </button>
                )
              ) : (
                <span className="text-xs text-muted-foreground">Read-only ledger access</span>
              )}
              <span className="font-mono text-[11px] text-muted-foreground">Currency: {invoice.currency}</span>
            </footer>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
