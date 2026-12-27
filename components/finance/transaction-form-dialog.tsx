'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  EXPENSE_CATEGORIES,
  FINANCE_CURRENCIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type FinanceCurrency,
  type FinanceTransaction,
  type PaymentMethod,
  type TransactionStatus,
  type TransactionType,
} from '@/lib/finance-data'

const fieldLabel = 'text-xs font-semibold text-foreground'
const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

export type TransactionDraft = {
  type: TransactionType
  title: string
  category: string
  amount: number
  currency: FinanceCurrency
  date: string
  status: TransactionStatus
  paymentMethod: PaymentMethod
  vendorOrClient: string
  reference: string
  projectId: string
  notes: string
}

function TransactionForm({
  initial,
  editing,
  projects,
  onSubmit,
  onCancel,
}: {
  initial: TransactionDraft
  editing: boolean
  projects: { id: string; name: string }[]
  onSubmit: (draft: TransactionDraft) => Promise<void>
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<TransactionDraft>(initial)
  const [amountText, setAmountText] = useState(initial.amount > 0 ? String(initial.amount) : '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const categories = draft.type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES

  function switchType(nextType: TransactionType) {
    const nextCats = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
    setDraft((d) => ({
      ...d,
      type: nextType,
      category: (nextCats as readonly string[]).includes(d.category) ? d.category : nextCats[0],
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanTitle = draft.title.trim()
    const numericAmount = Number(amountText)
    if (cleanTitle.length < 2) {
      setError('Enter a clear transaction title (at least 2 characters).')
      return
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid positive amount.')
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
      setError('Select a valid transaction date.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await onSubmit({
        ...draft,
        title: cleanTitle,
        amount: Math.round(numericAmount * 100) / 100,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/50 p-1">
        {(['expense', 'income'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => switchType(t)}
            className={
              draft.type === t
                ? 'h-9 rounded-lg bg-card text-xs font-semibold capitalize text-primary shadow-(--shadow-card)'
                : 'h-9 rounded-lg text-xs font-medium capitalize text-muted-foreground hover:text-foreground'
            }
          >
            {t === 'expense' ? 'Expense' : 'Income'}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="tx-title" className={fieldLabel}>
          Title
        </label>
        <input
          id="tx-title"
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder={draft.type === 'expense' ? 'e.g. AWS Cloud Hosting — Dec' : 'e.g. Retainer Payment — Northstar'}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5 sm:col-span-1">
          <label htmlFor="tx-amount" className={fieldLabel}>
            Amount
          </label>
          <input
            id="tx-amount"
            type="number"
            step="0.01"
            min="0.01"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder="0.00"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tx-currency" className={fieldLabel}>
            Currency
          </label>
          <Select value={draft.currency} onValueChange={(v) => v && setDraft((d) => ({ ...d, currency: v as FinanceCurrency }))}>
            <SelectTrigger id="tx-currency" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FINANCE_CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tx-date" className={fieldLabel}>
            Date
          </label>
          <input
            id="tx-date"
            type="date"
            value={draft.date}
            onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tx-category" className={fieldLabel}>
            Category
          </label>
          <Select value={draft.category} onValueChange={(v) => v && setDraft((d) => ({ ...d, category: v }))}>
            <SelectTrigger id="tx-category" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tx-status" className={fieldLabel}>
            Status
          </label>
          <Select value={draft.status} onValueChange={(v) => v && setDraft((d) => ({ ...d, status: v as TransactionStatus }))}>
            <SelectTrigger id="tx-status" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tx-party" className={fieldLabel}>
            {draft.type === 'expense' ? 'Vendor' : 'Client / Source'}
          </label>
          <input
            id="tx-party"
            value={draft.vendorOrClient}
            onChange={(e) => setDraft((d) => ({ ...d, vendorOrClient: e.target.value }))}
            placeholder={draft.type === 'expense' ? 'e.g. Amazon Web Services' : 'e.g. Brightwater Group'}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tx-method" className={fieldLabel}>
            Payment Method
          </label>
          <Select value={draft.paymentMethod} onValueChange={(v) => v && setDraft((d) => ({ ...d, paymentMethod: v as PaymentMethod }))}>
            <SelectTrigger id="tx-method" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tx-ref" className={fieldLabel}>
            Reference / Receipt #
          </label>
          <input
            id="tx-ref"
            value={draft.reference}
            onChange={(e) => setDraft((d) => ({ ...d, reference: e.target.value }))}
            placeholder="e.g. INV-2420 or RCP-881"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tx-project" className={fieldLabel}>
            Linked Project (optional)
          </label>
          <Select
            value={draft.projectId || '__none__'}
            onValueChange={(v) => setDraft((d) => ({ ...d, projectId: !v || v === '__none__' ? '' : v }))}
          >
            <SelectTrigger id="tx-project" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">No linked project</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="tx-notes" className={fieldLabel}>
          Notes
        </label>
        <textarea
          id="tx-notes"
          rows={2}
          value={draft.notes}
          onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
          placeholder="Optional accounting or approval note…"
          className={`${inputClass} h-auto resize-none py-2`}
        />
      </div>

      <DialogFooter className="-mx-4 -mb-4 mt-1">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {submitting ? 'Saving…' : editing ? 'Save changes' : draft.type === 'expense' ? 'Record expense' : 'Record income'}
        </button>
      </DialogFooter>
    </form>
  )
}

export function TransactionFormDialog({
  open,
  onOpenChange,
  defaultType,
  editing,
  projects,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultType: TransactionType
  editing: FinanceTransaction | null
  projects: { id: string; name: string }[]
  onSubmit: (draft: TransactionDraft) => Promise<void>
}) {
  const todayIso = new Date().toISOString().slice(0, 10)
  const initial: TransactionDraft = editing
    ? {
        type: editing.type,
        title: editing.title,
        category: editing.category,
        amount: editing.amount,
        currency: editing.currency,
        date: editing.date,
        status: editing.status,
        paymentMethod: editing.paymentMethod,
        vendorOrClient: editing.vendorOrClient,
        reference: editing.reference,
        projectId: editing.projectId,
        notes: editing.notes,
      }
    : {
        type: defaultType,
        title: '',
        category: defaultType === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0],
        amount: 0,
        currency: 'USD',
        date: todayIso,
        status: 'completed',
        paymentMethod: 'Bank Transfer',
        vendorOrClient: '',
        reference: '',
        projectId: '',
        notes: '',
      }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit transaction' : 'Record transaction'}</DialogTitle>
          <DialogDescription>Log real workspace expenses or income directly into your MongoDB ledger.</DialogDescription>
        </DialogHeader>
        {open ? (
          <TransactionForm
            key={editing?.id || defaultType}
            initial={initial}
            editing={Boolean(editing)}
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
