'use client'

import {
  CheckCircle2,
  Copy,
  Download,
  Link2,
  Mail,
  PencilLine,
  Plus,
  Printer,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  formatMoney,
  invoiceStatusLabels,
  paymentMethods,
  type InvoicePaymentMethod,
  type InvoiceRecord,
  type InvoiceStatus,
} from '@/lib/invoices-data'
import { cn } from '@/lib/utils'

const statusBadgeStyles: Record<InvoiceStatus, string> = {
  paid: 'bg-secondary text-primary',
  partially_paid: 'bg-gold-soft text-gold-foreground',
  sent: 'bg-secondary/70 text-primary',
  pending: 'bg-gold-soft text-gold-foreground',
  overdue: 'bg-destructive/10 text-destructive',
  draft: 'bg-muted text-muted-foreground',
  cancelled: 'bg-muted text-muted-foreground',
}

export type ApiInvoice = InvoiceRecord

export function InvoiceDetailSheet({
  invoice,
  canEdit,
  canDelete,
  onOpenChange,
  onEdit,
  onRecordPayment,
  onReversePayment,
  onAction,
  onShareLink,
  onDelete,
}: {
  invoice: ApiInvoice | null
  canEdit: boolean
  canDelete: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (invoice: ApiInvoice) => void
  onRecordPayment: (
    id: string,
    payload: { amount: number; date: string; method: InvoicePaymentMethod; reference: string; notes: string },
  ) => Promise<void>
  onReversePayment: (invoiceId: string, paymentId: string) => Promise<void>
  onAction: (id: string, action: 'mark_paid' | 'send_reminder' | 'mark_sent' | 'cancel') => void
  onShareLink: (id: string, action: 'generate' | 'revoke') => Promise<string>
  onDelete: (id: string) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [showPayForm, setShowPayForm] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [payMethod, setPayMethod] = useState<InvoicePaymentMethod>('Bank Transfer')
  const [payRef, setPayRef] = useState('')
  const [payNotes, setPayNotes] = useState('')
  const [payBusy, setPayBusy] = useState(false)
  const [payError, setPayError] = useState('')
  const [copied, setCopied] = useState(false)

  const subtotal = invoice?.subtotal ?? 0
  const discount = invoice?.discountAmount ?? 0
  const tax = invoice?.taxAmount ?? 0
  const total = invoice?.total ?? 0
  const paid = invoice?.amountPaid ?? 0
  const balanceDue = invoice?.balanceDue ?? Math.max(0, total - paid)

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault()
    if (!invoice) return
    const amt = Number(payAmount)
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Enter a valid positive amount.')
      return
    }
    if (payRef.trim().length < 2) {
      setPayError('Transaction reference is required to prevent duplicates.')
      return
    }
    setPayBusy(true)
    setPayError('')
    try {
      await onRecordPayment(invoice.id, {
        amount: amt,
        date: payDate,
        method: payMethod,
        reference: payRef.trim(),
        notes: payNotes.trim(),
      })
      setShowPayForm(false)
      setPayAmount('')
      setPayRef('')
      setPayNotes('')
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Unable to record payment.')
    } finally {
      setPayBusy(false)
    }
  }

  async function handleCopyShare() {
    if (!invoice) return
    const url = await onShareLink(invoice.id, 'generate')
    if (url && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <Sheet
      open={invoice !== null}
      onOpenChange={(open) => {
        if (!open) {
          setConfirmDelete(false)
          setShowPayForm(false)
          setPayError('')
        }
        onOpenChange(open)
      }}
    >
      <SheetContent className="flex w-full flex-col gap-0 border-border p-0 sm:max-w-lg">
        {invoice ? (
          <>
            <SheetHeader className="gap-3 border-b border-border px-6 pt-6 pb-5">
              <div className="flex items-start justify-between gap-3 pr-8">
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-xs text-muted-foreground">
                    {invoice.number} · {invoice.paymentTerms || 'Net 14'}
                  </span>
                  <SheetTitle className="text-xl font-semibold tracking-tight text-foreground">
                    {invoice.clientCompany}
                  </SheetTitle>
                  <SheetDescription className="text-sm text-muted-foreground">
                    {invoice.project} {invoice.clientContact ? `· ${invoice.clientContact}` : ''}
                  </SheetDescription>
                </div>
                <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', statusBadgeStyles[invoice.status])}>
                  {invoiceStatusLabels[invoice.status]}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canEdit && invoice.status !== 'paid' && invoice.status !== 'cancelled' && balanceDue > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPayAmount(String(balanceDue))
                      setShowPayForm((v) => !v)
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Record payment
                  </button>
                ) : null}
                {canEdit && invoice.status === 'draft' ? (
                  <button
                    type="button"
                    onClick={() => onAction(invoice.id, 'mark_sent')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Send className="size-3.5 text-primary" aria-hidden="true" />
                    Mark sent
                  </button>
                ) : null}
                {canEdit && ['sent', 'pending', 'partially_paid', 'overdue'].includes(invoice.status) ? (
                  <button
                    type="button"
                    onClick={() => onAction(invoice.id, 'send_reminder')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Send className="size-3.5 text-primary" aria-hidden="true" />
                    Reminder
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
                {canEdit ? (
                  <button
                    type="button"
                    onClick={handleCopyShare}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-primary hover:bg-secondary/50"
                  >
                    {copied ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : <Link2 className="size-3.5" aria-hidden="true" />}
                    {copied ? 'Link copied' : 'Share link'}
                  </button>
                ) : null}
                <a
                  href={`/api/invoices/${invoice.id}/pdf`}
                  download={`${invoice.number}.pdf`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-primary hover:bg-secondary/50"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  PDF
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

            <div className="scrollbar-thin flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
              {/* Record Partial / Full Payment Inline Form */}
              {showPayForm ? (
                <form onSubmit={submitPayment} className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-secondary/30 p-4">
                  <p className="text-xs font-semibold text-foreground">
                    Record Payment (Balance Due: {formatMoney(balanceDue, invoice.currency)})
                  </p>
                  {payError ? (
                    <p role="alert" className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
                      {payError}
                    </p>
                  ) : null}
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                      Amount ({invoice.currency})
                      <input
                        type="number"
                        step="0.01"
                        min={0.01}
                        max={balanceDue}
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                      Date
                      <input
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
                        required
                      />
                    </label>
                    <div className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                      <span>Method</span>
                      <Select value={payMethod} onValueChange={(v) => v && setPayMethod(v as InvoicePaymentMethod)}>
                        <SelectTrigger className="h-9 rounded-lg border-border bg-card text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {paymentMethods.map((m) => (
                            <SelectItem key={m} value={m}>
                              {m}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <label className="flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
                      Transaction Ref *
                      <input
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="WIRE-10293"
                        className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
                        required
                      />
                    </label>
                  </div>
                  <input
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Optional payment note…"
                    className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPayForm(false)}
                      className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={payBusy}
                      className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      {payBusy ? 'Saving…' : 'Save & Sync Finance'}
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <p className="text-[11px] text-muted-foreground">Total</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-foreground tabular-nums">
                    {formatMoney(total, invoice.currency)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-secondary/50 p-3">
                  <p className="text-[11px] text-primary">Paid</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-primary tabular-nums">
                    {formatMoney(paid, invoice.currency)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <p className="text-[11px] text-muted-foreground">Balance Due</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-foreground tabular-nums">
                    {formatMoney(balanceDue, invoice.currency)}
                  </p>
                </div>
              </div>

              {invoice.shareToken ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs">
                  <span className="truncate font-mono text-muted-foreground">/invoice/{invoice.shareToken}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button type="button" onClick={handleCopyShare} className="rounded p-1 text-primary hover:bg-muted" aria-label="Copy link">
                      <Copy className="size-3.5" aria-hidden="true" />
                    </button>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => onShareLink(invoice.id, 'revoke')}
                        className="rounded p-1 text-destructive hover:bg-destructive/10"
                        aria-label="Revoke share link"
                      >
                        <XCircle className="size-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}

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
                            {item.taxRate ? ` · Tax ${item.taxRate}%` : ''}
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
                      <span>Tax</span>
                      <span className="font-mono tabular-nums">{formatMoney(tax, invoice.currency)}</span>
                    </div>
                    <div className="mt-1 flex justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
                      <span>Total</span>
                      <span className="font-mono text-primary tabular-nums">{formatMoney(total, invoice.currency)}</span>
                    </div>
                  </div>
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                  Payment History ({invoice.payments?.length ?? 0})
                </h3>
                {!invoice.payments?.length ? (
                  <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
                    No payments recorded yet.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {invoice.payments.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs">
                        <div>
                          <p className="font-semibold text-foreground">
                            {formatMoney(p.amount, invoice.currency)} · {p.method}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {p.date} · Ref: {p.reference}
                          </p>
                        </div>
                        {canDelete ? (
                          <button
                            type="button"
                            onClick={() => onReversePayment(invoice.id, p.id)}
                            className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            title="Reverse payment"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {invoice.notes ? (
                <section className="flex flex-col gap-1.5">
                  <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">Notes</h3>
                  <p className="rounded-xl border border-border bg-background p-3 text-sm leading-relaxed text-muted-foreground">
                    {invoice.notes}
                  </p>
                </section>
              ) : null}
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
              {canEdit && invoice.status !== 'cancelled' && invoice.status !== 'paid' ? (
                <button
                  type="button"
                  onClick={() => onAction(invoice.id, 'cancel')}
                  className="text-xs font-medium text-muted-foreground hover:text-destructive"
                >
                  Cancel invoice
                </button>
              ) : (
                <span className="font-mono text-[11px] text-muted-foreground">Due: {invoice.dueDate}</span>
              )}
            </footer>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
