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
  BUDGET_PERIODS,
  EXPENSE_CATEGORIES,
  FINANCE_CURRENCIES,
  type BudgetPeriod,
  type FinanceBudget,
  type FinanceCurrency,
} from '@/lib/finance-data'

const fieldLabel = 'text-xs font-semibold text-foreground'
const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export type BudgetDraft = {
  name: string
  category: string
  period: BudgetPeriod
  year: number
  month: number | null
  quarter: number | null
  amountLimit: number
  currency: FinanceCurrency
  notes: string
}

function BudgetForm({
  initial,
  editing,
  onSubmit,
  onCancel,
}: {
  initial: BudgetDraft
  editing: boolean
  onSubmit: (draft: BudgetDraft) => Promise<void>
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<BudgetDraft>(initial)
  const [limitText, setLimitText] = useState(initial.amountLimit > 0 ? String(initial.amountLimit) : '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanName = draft.name.trim()
    const limitNum = Number(limitText)
    if (cleanName.length < 2) {
      setError('Enter a budget name (at least 2 characters).')
      return
    }
    if (!Number.isFinite(limitNum) || limitNum <= 0) {
      setError('Enter a valid positive budget limit.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await onSubmit({
        ...draft,
        name: cleanName,
        amountLimit: Math.round(limitNum * 100) / 100,
        month: draft.period === 'monthly' ? (draft.month ?? new Date().getUTCMonth() + 1) : null,
        quarter: draft.period === 'quarterly' ? (draft.quarter ?? Math.ceil((new Date().getUTCMonth() + 1) / 3)) : null,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save budget.')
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

      <div className="flex flex-col gap-1.5">
        <label htmlFor="b-name" className={fieldLabel}>
          Budget Name
        </label>
        <input
          id="b-name"
          value={draft.name}
          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
          placeholder="e.g. Cloud & SaaS Operations"
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="b-cat" className={fieldLabel}>
            Expense Category
          </label>
          <Select value={draft.category} onValueChange={(v) => v && setDraft((d) => ({ ...d, category: v }))}>
            <SelectTrigger id="b-cat" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPENSE_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="b-period" className={fieldLabel}>
            Period
          </label>
          <Select
            value={draft.period}
            onValueChange={(v) => {
              if (!v) return
              const next = v as BudgetPeriod
              setDraft((d) => ({
                ...d,
                period: next,
                month: next === 'monthly' ? (d.month ?? new Date().getUTCMonth() + 1) : null,
                quarter: next === 'quarterly' ? (d.quarter ?? Math.ceil((new Date().getUTCMonth() + 1) / 3)) : null,
              }))
            }}
          >
            <SelectTrigger id="b-period" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BUDGET_PERIODS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="b-year" className={fieldLabel}>
            Year
          </label>
          <input
            id="b-year"
            type="number"
            min="2020"
            max="2100"
            value={draft.year}
            onChange={(e) => setDraft((d) => ({ ...d, year: Number(e.target.value) || new Date().getUTCFullYear() }))}
            className={inputClass}
          />
        </div>

        {draft.period === 'monthly' ? (
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="b-month" className={fieldLabel}>
              Month
            </label>
            <Select
              value={String(draft.month ?? 1)}
              onValueChange={(v) => v && setDraft((d) => ({ ...d, month: Number(v) }))}
            >
              <SelectTrigger id="b-month" className="h-10! w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m, idx) => (
                  <SelectItem key={m} value={String(idx + 1)}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : draft.period === 'quarterly' ? (
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="b-quarter" className={fieldLabel}>
              Quarter
            </label>
            <Select
              value={String(draft.quarter ?? 1)}
              onValueChange={(v) => v && setDraft((d) => ({ ...d, quarter: Number(v) }))}
            >
              <SelectTrigger id="b-quarter" className="h-10! w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Q1 (Jan – Mar)</SelectItem>
                <SelectItem value="2">Q2 (Apr – Jun)</SelectItem>
                <SelectItem value="3">Q3 (Jul – Sep)</SelectItem>
                <SelectItem value="4">Q4 (Oct – Dec)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : (
          <div className="flex items-end pb-2 sm:col-span-2">
            <p className="text-xs text-muted-foreground">Tracks all expenses in this category across full year {draft.year}.</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="b-limit" className={fieldLabel}>
            Spending Limit
          </label>
          <input
            id="b-limit"
            type="number"
            min="1"
            step="0.01"
            value={limitText}
            onChange={(e) => setLimitText(e.target.value)}
            placeholder="e.g. 5000"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="b-curr" className={fieldLabel}>
            Currency
          </label>
          <Select value={draft.currency} onValueChange={(v) => v && setDraft((d) => ({ ...d, currency: v as FinanceCurrency }))}>
            <SelectTrigger id="b-curr" className="h-10! w-full bg-card">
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
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="b-notes" className={fieldLabel}>
          Notes
        </label>
        <textarea
          id="b-notes"
          rows={2}
          value={draft.notes}
          onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
          placeholder="Optional spending threshold note…"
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
          {submitting ? 'Saving…' : editing ? 'Save budget' : 'Create budget'}
        </button>
      </DialogFooter>
    </form>
  )
}

export function BudgetFormDialog({
  open,
  onOpenChange,
  defaultYear,
  editing,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultYear: number
  editing: FinanceBudget | null
  onSubmit: (draft: BudgetDraft) => Promise<void>
}) {
  const initial: BudgetDraft = editing
    ? {
        name: editing.name,
        category: editing.category,
        period: editing.period,
        year: editing.year,
        month: editing.month,
        quarter: editing.quarter,
        amountLimit: editing.amountLimit,
        currency: editing.currency,
        notes: editing.notes,
      }
    : {
        name: '',
        category: EXPENSE_CATEGORIES[0],
        period: 'monthly',
        year: defaultYear,
        month: new Date().getUTCMonth() + 1,
        quarter: null,
        amountLimit: 0,
        currency: 'USD',
        notes: '',
      }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit budget' : 'Create budget'}</DialogTitle>
          <DialogDescription>Track real MongoDB expenses against your monthly, quarterly, or annual spending cap.</DialogDescription>
        </DialogHeader>
        {open ? (
          <BudgetForm
            key={editing?.id || 'new'}
            initial={initial}
            editing={Boolean(editing)}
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
