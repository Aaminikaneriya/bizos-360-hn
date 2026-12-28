'use client'

import { Plus, ReceiptText, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  calculateInvoiceAmounts,
  currencies,
  formatMoney,
  invoiceStatusLabels,
  invoiceStatuses,
  paymentTermsOptions,
  type CurrencyCode,
  type InvoiceLineItem,
  type InvoiceRecord,
  type InvoiceStatus,
} from '@/lib/invoices-data'

export type InvoiceClientOption = {
  id?: string
  company: string
  name: string
  email: string
}

export type InvoiceDraft = {
  clientId?: string
  clientCompany: string
  clientContact: string
  clientEmail: string
  project: string
  issueDate: string
  dueDate: string
  paymentTerms: string
  status: InvoiceStatus
  currency: CurrencyCode
  taxRate: number
  discountAmount: number
  items: InvoiceLineItem[]
  notes: string
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none aria-invalid:border-destructive'

function blankLine(): InvoiceLineItem {
  return { id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, description: '', quantity: 1, unitPrice: 0, taxRate: 0 }
}

function InvoiceForm({
  todayIso,
  editing,
  clients,
  projects,
  onSubmit,
  onCancel,
}: {
  todayIso: string
  editing: InvoiceRecord | null
  clients: InvoiceClientOption[]
  projects: string[]
  onSubmit: (draft: InvoiceDraft) => Promise<void>
  onCancel: () => void
}) {
  const defaultClient = clients[0] ?? { id: undefined, company: '', name: '', email: '' }
  const [clientId, setClientId] = useState<string | undefined>(editing?.clientId ?? defaultClient.id)
  const [clientCompany, setClientCompany] = useState(editing?.clientCompany ?? defaultClient.company)
  const [clientContact, setClientContact] = useState(editing?.clientContact ?? defaultClient.name)
  const [clientEmail, setClientEmail] = useState(editing?.clientEmail ?? defaultClient.email)
  const [project, setProject] = useState(editing?.project ?? projects[0] ?? 'General Retainer')
  const [issueDate, setIssueDate] = useState(editing?.issueDate ?? todayIso)
  const [dueDate, setDueDate] = useState(editing?.dueDate ?? todayIso)
  const [paymentTerms, setPaymentTerms] = useState(editing?.paymentTerms ?? 'Net 14')
  const [status, setStatus] = useState<InvoiceStatus>(editing?.status ?? 'draft')
  const [currency, setCurrency] = useState<CurrencyCode>(editing?.currency ?? 'USD')
  const [taxRate, setTaxRate] = useState(editing?.taxRate ?? 0)
  const [discountAmount, setDiscountAmount] = useState(editing?.discountAmount ?? 0)
  const [items, setItems] = useState<InvoiceLineItem[]>(
    editing?.items.length ? editing.items.map((it) => ({ ...it, taxRate: it.taxRate ?? 0 })) : [blankLine()],
  )
  const [notes, setNotes] = useState(editing?.notes ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const amounts = calculateInvoiceAmounts({ items, taxRate, discountAmount })

  function handleClientSelect(companyName: string) {
    setClientCompany(companyName)
    const match = clients.find((c) => c.company === companyName)
    if (match) {
      setClientId(match.id)
      setClientContact(match.name)
      setClientEmail(match.email)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanItems = items.filter((item) => item.description.trim().length > 0 && item.unitPrice >= 0 && item.quantity > 0)
    if (!clientCompany.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())) {
      setError('Enter a client company and valid billing email.')
      return
    }
    if (!cleanItems.length || cleanItems.every((i) => i.unitPrice <= 0)) {
      setError('Add at least one line item with a description and positive unit price.')
      return
    }
    if (dueDate < issueDate) {
      setError('Due date cannot be earlier than the issue date.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSubmit({
        clientId,
        clientCompany: clientCompany.trim(),
        clientContact: clientContact.trim(),
        clientEmail: clientEmail.trim(),
        project: project.trim() || 'General Retainer',
        issueDate,
        dueDate,
        paymentTerms,
        status,
        currency,
        taxRate: Math.max(0, Math.min(50, Number(taxRate) || 0)),
        discountAmount: Math.max(0, Number(discountAmount) || 0),
        items: cleanItems.map((it) => ({
          ...it,
          taxRate: Math.max(0, Math.min(50, Number(it.taxRate) || 0)),
        })),
        notes: notes.trim(),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save invoice')
    } finally {
      setSaving(false)
    }
  }

  const companyOptions = Array.from(new Set([clientCompany, ...clients.map((c) => c.company)].filter(Boolean)))
  const projectOptions = Array.from(new Set([project, ...projects, 'General Retainer'].filter(Boolean)))

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="scrollbar-thin flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
        {error ? (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="inv-client" className="text-xs font-semibold text-foreground">
              Client
            </label>
            {companyOptions.length > 0 ? (
              <Select value={clientCompany} onValueChange={(v) => v && handleClientSelect(v)}>
                <SelectTrigger id="inv-client" className="h-10! w-full bg-card">
                  <SelectValue placeholder="Select client" />
                </SelectTrigger>
                <SelectContent>
                  {companyOptions.map((company) => (
                    <SelectItem key={company} value={company}>
                      {company}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <input id="inv-client" value={clientCompany} onChange={(e) => setClientCompany(e.target.value)} placeholder="Company name" className={inputClass} />
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="inv-email" className="text-xs font-semibold text-foreground">
              Billing email
            </label>
            <input id="inv-email" type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} placeholder="billing@client.com" className={inputClass} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="inv-contact" className="text-xs font-semibold text-foreground">
              Client contact
            </label>
            <input id="inv-contact" value={clientContact} onChange={(e) => setClientContact(e.target.value)} placeholder="Accounts payable lead" className={inputClass} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="inv-project" className="text-xs font-semibold text-foreground">
              Project / Engagement
            </label>
            <Select value={project} onValueChange={(v) => v && setProject(v)}>
              <SelectTrigger id="inv-project" className="h-10! w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {projectOptions.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="inv-issue" className="text-xs font-semibold text-foreground">
              Issue date
            </label>
            <input id="inv-issue" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={inputClass} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="inv-due" className="text-xs font-semibold text-foreground">
                Due date
              </label>
              <input id="inv-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="inv-terms" className="text-xs font-semibold text-foreground">
                Terms
              </label>
              <Select value={paymentTerms} onValueChange={(v) => v && setPaymentTerms(v)}>
                <SelectTrigger id="inv-terms" className="h-10! w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {paymentTermsOptions.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="inv-status" className="text-xs font-semibold text-foreground">
              Status
            </label>
            <Select value={status} onValueChange={(v) => v && setStatus(v as InvoiceStatus)}>
              <SelectTrigger id="inv-status" className="h-10! w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {invoiceStatuses.map((s) => (
                  <SelectItem key={s} value={s}>
                    {invoiceStatusLabels[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="inv-currency" className="text-xs font-semibold text-foreground">
                Currency
              </label>
              <Select value={currency} onValueChange={(v) => v && setCurrency(v as CurrencyCode)}>
                <SelectTrigger id="inv-currency" className="h-10! w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="inv-disc" className="text-xs font-semibold text-foreground">
                Discount
              </label>
              <input
                id="inv-disc"
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="inv-tax" className="text-xs font-semibold text-foreground">
                Tax %
              </label>
              <input
                id="inv-tax"
                type="number"
                min={0}
                max={50}
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
              Line items (Qty · Unit Price · Line Tax %)
            </span>
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, blankLine()])}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-secondary"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Add item
            </button>
          </div>

          <div className="flex flex-col gap-2">
            {items.map((item, idx) => (
              <div key={item.id} className="grid grid-cols-[1fr_64px_96px_64px_36px] items-center gap-2">
                <input
                  aria-label={`Line item ${idx + 1} description`}
                  value={item.description}
                  onChange={(e) => {
                    setError('')
                    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, description: e.target.value } : x)))
                  }}
                  placeholder="Product or service description"
                  className={inputClass}
                />
                <input
                  aria-label={`Line item ${idx + 1} quantity`}
                  type="number"
                  min={0.01}
                  step="any"
                  value={item.quantity}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, quantity: Math.max(0.01, Number(e.target.value) || 1) } : x)))
                  }
                  className={`${inputClass} text-center tabular-nums`}
                />
                <input
                  aria-label={`Line item ${idx + 1} unit price`}
                  type="number"
                  min={0}
                  step="any"
                  value={item.unitPrice || ''}
                  onChange={(e) => {
                    setError('')
                    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, unitPrice: Math.max(0, Number(e.target.value) || 0) } : x)))
                  }}
                  placeholder="Price"
                  className={`${inputClass} text-right tabular-nums`}
                />
                <input
                  aria-label={`Line item ${idx + 1} tax %`}
                  type="number"
                  min={0}
                  max={50}
                  value={item.taxRate ?? 0}
                  onChange={(e) =>
                    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, taxRate: Math.max(0, Math.min(50, Number(e.target.value) || 0)) } : x)))
                  }
                  placeholder="0%"
                  className={`${inputClass} text-center tabular-nums`}
                />
                <button
                  type="button"
                  disabled={items.length <= 1}
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                  aria-label="Remove line item"
                  className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-end gap-5 rounded-xl bg-muted/50 px-4 py-3 text-xs">
            <span className="text-muted-foreground">
              Subtotal: <span className="font-mono font-medium text-foreground tabular-nums">{formatMoney(amounts.subtotal, currency)}</span>
            </span>
            {amounts.discountAmount > 0 ? (
              <span className="text-muted-foreground">
                Discount: <span className="font-mono font-medium text-foreground tabular-nums">-{formatMoney(amounts.discountAmount, currency)}</span>
              </span>
            ) : null}
            <span className="text-muted-foreground">
              Tax: <span className="font-mono font-medium text-foreground tabular-nums">{formatMoney(amounts.taxAmount, currency)}</span>
            </span>
            <span className="text-sm font-semibold text-foreground">
              Total: <span className="font-mono text-base text-primary tabular-nums">{formatMoney(amounts.total, currency)}</span>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="inv-notes" className="text-xs font-semibold text-foreground">
            Payment instructions / Notes
          </label>
          <textarea
            id="inv-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Wire details, PO reference or Net terms…"
            className={`${inputClass} h-auto resize-none py-2 leading-relaxed`}
          />
        </div>
      </div>

      <DialogFooter className="m-0 rounded-b-2xl border-t border-border bg-muted/50 px-6 py-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90 disabled:opacity-60"
        >
          {saving ? 'Saving…' : editing ? 'Save invoice' : 'Create invoice'}
        </button>
      </DialogFooter>
    </form>
  )
}

export function InvoiceFormDialog({
  open,
  onOpenChange,
  todayIso,
  editing,
  clients,
  projects,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  todayIso: string
  editing: InvoiceRecord | null
  clients: InvoiceClientOption[]
  projects: string[]
  onSubmit: (draft: InvoiceDraft) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(92dvh,800px)] flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-2xl">
        <DialogHeader className="flex-row items-start gap-4 border-b border-border px-6 pt-6 pb-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <ReceiptText className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            <DialogTitle className="text-lg font-semibold tracking-tight">
              {editing ? `Edit ${editing.number}` : 'Create invoice'}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Prepare line items, per-item tax, payment terms, discounts and client details.
            </DialogDescription>
          </div>
        </DialogHeader>
        {open ? (
          <InvoiceForm
            key={editing?.id ?? 'new'}
            todayIso={todayIso}
            editing={editing}
            clients={clients}
            projects={projects}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (draft) => {
              await onSubmit(draft)
              onOpenChange(false)
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
