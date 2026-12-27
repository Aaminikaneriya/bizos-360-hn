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
  PAYROLL_CURRENCIES,
  PAYROLL_PAYMENT_METHODS,
  calculatePayrollTotals,
  formatPayrollMoney,
  type PayrollCurrency,
  type PayrollPaymentMethod,
  type PayrollPeriodType,
  type SalaryProfileItem,
} from '@/lib/payroll-data'

const fieldLabel = 'text-xs font-semibold text-foreground'
const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

export type SalaryProfileDraft = {
  membershipId: string
  payFrequency: PayrollPeriodType
  currency: PayrollCurrency
  basicSalary: number
  allowances: number
  defaultDeductions: number
  taxRatePct: number
  paymentMethod: PayrollPaymentMethod
  bankAccountLast4: string
  effectiveDate: string
  notes: string
}

function SalaryProfileForm({
  employee,
  onSubmit,
  onCancel,
}: {
  employee: SalaryProfileItem
  onSubmit: (draft: SalaryProfileDraft) => Promise<void>
  onCancel: () => void
}) {
  const [payFrequency, setPayFrequency] = useState<PayrollPeriodType>(employee.payFrequency)
  const [currency, setCurrency] = useState<PayrollCurrency>(employee.currency)
  const [basicSalary, setBasicSalary] = useState(employee.basicSalary > 0 ? String(employee.basicSalary) : '')
  const [allowances, setAllowances] = useState(employee.allowances > 0 ? String(employee.allowances) : '0')
  const [defaultDeductions, setDefaultDeductions] = useState(
    employee.defaultDeductions > 0 ? String(employee.defaultDeductions) : '0',
  )
  const [taxRatePct, setTaxRatePct] = useState(employee.taxRatePct > 0 ? String(employee.taxRatePct) : '0')
  const [paymentMethod, setPaymentMethod] = useState<PayrollPaymentMethod>(employee.paymentMethod)
  const [bankAccountLast4, setBankAccountLast4] = useState(employee.bankAccountLast4 || '')
  const [effectiveDate, setEffectiveDate] = useState(
    employee.effectiveDate || new Date().toISOString().slice(0, 10),
  )
  const [notes, setNotes] = useState(employee.notes || '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const preview = calculatePayrollTotals({
    basicSalary: Number(basicSalary) || 0,
    allowances: Number(allowances) || 0,
    deductions: Number(defaultDeductions) || 0,
    taxRatePct: Number(taxRatePct) || 0,
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const basicNum = Number(basicSalary)
    if (!Number.isFinite(basicNum) || basicNum < 0) {
      setError('Enter a valid basic salary amount.')
      return
    }
    const taxNum = Number(taxRatePct)
    if (!Number.isFinite(taxNum) || taxNum < 0 || taxNum > 60) {
      setError('Tax rate must be between 0% and 60%.')
      return
    }
    if (bankAccountLast4 && !/^\d{1,4}$/.test(bankAccountLast4.trim())) {
      setError('Enter only the last 4 digits of the bank account.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      await onSubmit({
        membershipId: employee.membershipId,
        payFrequency,
        currency,
        basicSalary: basicNum,
        allowances: Math.max(0, Number(allowances) || 0),
        defaultDeductions: Math.max(0, Number(defaultDeductions) || 0),
        taxRatePct: taxNum,
        paymentMethod,
        bankAccountLast4: bankAccountLast4.trim(),
        effectiveDate,
        notes: notes.trim(),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save salary profile.')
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

      <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
          {employee.employeeInitials}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{employee.employeeName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {employee.jobTitle} · {employee.department}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-freq" className={fieldLabel}>
            Pay Frequency
          </label>
          <Select value={payFrequency} onValueChange={(v) => v && setPayFrequency(v as PayrollPeriodType)}>
            <SelectTrigger id="sal-freq" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-curr" className={fieldLabel}>
            Currency
          </label>
          <Select value={currency} onValueChange={(v) => v && setCurrency(v as PayrollCurrency)}>
            <SelectTrigger id="sal-curr" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYROLL_CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-date" className={fieldLabel}>
            Effective Date
          </label>
          <input
            id="sal-date"
            type="date"
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-basic" className={fieldLabel}>
            Basic Salary ({payFrequency})
          </label>
          <input
            id="sal-basic"
            type="number"
            min="0"
            step="0.01"
            value={basicSalary}
            onChange={(e) => setBasicSalary(e.target.value)}
            placeholder="e.g. 5500"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-allow" className={fieldLabel}>
            Standard Allowances
          </label>
          <input
            id="sal-allow"
            type="number"
            min="0"
            step="0.01"
            value={allowances}
            onChange={(e) => setAllowances(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-ded" className={fieldLabel}>
            Default Deductions
          </label>
          <input
            id="sal-ded"
            type="number"
            min="0"
            step="0.01"
            value={defaultDeductions}
            onChange={(e) => setDefaultDeductions(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-tax" className={fieldLabel}>
            Tax Rate (%)
          </label>
          <input
            id="sal-tax"
            type="number"
            min="0"
            max="60"
            step="0.1"
            value={taxRatePct}
            onChange={(e) => setTaxRatePct(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-method" className={fieldLabel}>
            Payment Method
          </label>
          <Select value={paymentMethod} onValueChange={(v) => v && setPaymentMethod(v as PayrollPaymentMethod)}>
            <SelectTrigger id="sal-method" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYROLL_PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sal-last4" className={fieldLabel}>
            Account Last 4 Digits (optional)
          </label>
          <input
            id="sal-last4"
            maxLength={4}
            value={bankAccountLast4}
            onChange={(e) => setBankAccountLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="4242"
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-xl border border-primary/20 bg-secondary/50 p-3 text-center">
        <div>
          <p className="text-[11px] text-muted-foreground">Gross</p>
          <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
            {formatPayrollMoney(preview.grossSalary, currency)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Tax + Ded.</p>
          <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
            −{formatPayrollMoney(preview.totalDeductions, currency)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Est. Net</p>
          <p className="font-mono text-sm font-bold text-primary tabular-nums">
            {formatPayrollMoney(preview.netSalary, currency)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="sal-notes" className={fieldLabel}>
          Compensation Note
        </label>
        <textarea
          id="sal-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional contract or adjustment note…"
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
          {submitting ? 'Saving…' : 'Save salary profile'}
        </button>
      </DialogFooter>
    </form>
  )
}

export function SalaryProfileDialog({
  open,
  onOpenChange,
  employee,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  employee: SalaryProfileItem | null
  onSubmit: (draft: SalaryProfileDraft) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Configure employee salary</DialogTitle>
          <DialogDescription>
            Linked directly to your existing Team member record — no duplicate employee entries.
          </DialogDescription>
        </DialogHeader>
        {open && employee ? (
          <SalaryProfileForm
            key={employee.membershipId}
            employee={employee}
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
