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
  type PayrollRecordItem,
  type SalaryProfileItem,
} from '@/lib/payroll-data'

const fieldLabel = 'text-xs font-semibold text-foreground'
const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

function defaultPeriodRange(periodType: PayrollPeriodType) {
  const now = new Date()
  if (periodType === 'weekly') {
    const day = now.getUTCDay()
    const mondayOffset = (day + 6) % 7
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - mondayOffset))
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + 6))
    const startIso = start.toISOString().slice(0, 10)
    const endIso = end.toISOString().slice(0, 10)
    return {
      periodLabel: `Week of ${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`,
      periodStart: startIso,
      periodEnd: endIso,
    }
  }
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth()
  const start = new Date(Date.UTC(y, m, 1))
  const end = new Date(Date.UTC(y, m + 1, 0))
  return {
    periodLabel: start.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
    periodStart: start.toISOString().slice(0, 10),
    periodEnd: end.toISOString().slice(0, 10),
  }
}

export type PayrollRunPayload =
  | {
      mode: 'single'
      membershipId: string
      periodType: PayrollPeriodType
      periodLabel: string
      periodStart: string
      periodEnd: string
      currency: PayrollCurrency
      basicSalary: number
      allowances: number
      bonuses: number
      incentives: number
      deductions: number
      taxRatePct: number
      paymentMethod: PayrollPaymentMethod
      notes: string
    }
  | {
      mode: 'batch'
      periodType: PayrollPeriodType
      periodLabel: string
      periodStart: string
      periodEnd: string
      bonuses: number
      incentives: number
      notes: string
    }

function PayrollRunForm({
  salaries,
  editing,
  onSubmit,
  onCancel,
}: {
  salaries: SalaryProfileItem[]
  editing: PayrollRecordItem | null
  onSubmit: (payload: PayrollRunPayload) => Promise<void>
  onCancel: () => void
}) {
  const initialRange = editing
    ? { periodLabel: editing.periodLabel, periodStart: editing.periodStart, periodEnd: editing.periodEnd }
    : defaultPeriodRange('monthly')

  const [mode, setMode] = useState<'single' | 'batch'>('single')
  const [periodType, setPeriodType] = useState<PayrollPeriodType>(editing?.periodType ?? 'monthly')
  const [periodLabel, setPeriodLabel] = useState(initialRange.periodLabel)
  const [periodStart, setPeriodStart] = useState(initialRange.periodStart)
  const [periodEnd, setPeriodEnd] = useState(initialRange.periodEnd)

  const initialEmpId = editing?.membershipId || salaries[0]?.membershipId || ''
  const initialEmp = salaries.find((s) => s.membershipId === initialEmpId)

  const [membershipId, setMembershipId] = useState(initialEmpId)
  const [currency, setCurrency] = useState<PayrollCurrency>(editing?.currency ?? initialEmp?.currency ?? 'USD')
  const [basicSalary, setBasicSalary] = useState(
    String(editing?.basicSalary ?? initialEmp?.basicSalary ?? 0),
  )
  const [allowances, setAllowances] = useState(
    String(editing?.allowances ?? initialEmp?.allowances ?? 0),
  )
  const [bonuses, setBonuses] = useState(String(editing?.bonuses ?? 0))
  const [incentives, setIncentives] = useState(String(editing?.incentives ?? 0))
  const [deductions, setDeductions] = useState(
    String(editing?.deductions ?? initialEmp?.defaultDeductions ?? 0),
  )
  const [taxRatePct, setTaxRatePct] = useState(
    String(editing?.taxRatePct ?? initialEmp?.taxRatePct ?? 0),
  )
  const [paymentMethod, setPaymentMethod] = useState<PayrollPaymentMethod>(
    editing?.paymentMethod ?? initialEmp?.paymentMethod ?? 'Bank Transfer',
  )
  const [notes, setNotes] = useState(editing?.notes ?? '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const matchingConfiguredCount = salaries.filter((s) => s.configured && s.payFrequency === periodType).length

  const preview = calculatePayrollTotals({
    basicSalary: Number(basicSalary) || 0,
    allowances: Number(allowances) || 0,
    bonuses: Number(bonuses) || 0,
    incentives: Number(incentives) || 0,
    deductions: Number(deductions) || 0,
    taxRatePct: Number(taxRatePct) || 0,
  })

  function handleEmployeeChange(nextId: string) {
    setMembershipId(nextId)
    const found = salaries.find((s) => s.membershipId === nextId)
    if (found && !editing) {
      setCurrency(found.currency)
      setBasicSalary(String(found.basicSalary))
      setAllowances(String(found.allowances))
      setDeductions(String(found.defaultDeductions))
      setTaxRatePct(String(found.taxRatePct))
      setPaymentMethod(found.paymentMethod)
      setPeriodType(found.payFrequency)
      const range = defaultPeriodRange(found.payFrequency)
      setPeriodLabel(range.periodLabel)
      setPeriodStart(range.periodStart)
      setPeriodEnd(range.periodEnd)
    }
  }

  function handlePeriodTypeChange(nextType: PayrollPeriodType) {
    setPeriodType(nextType)
    if (!editing) {
      const range = defaultPeriodRange(nextType)
      setPeriodLabel(range.periodLabel)
      setPeriodStart(range.periodStart)
      setPeriodEnd(range.periodEnd)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (periodLabel.trim().length < 2) {
      setError('Enter a clear period label.')
      return
    }
    if (periodEnd < periodStart) {
      setError('End date must be on or after start date.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      if (!editing && mode === 'batch') {
        await onSubmit({
          mode: 'batch',
          periodType,
          periodLabel: periodLabel.trim(),
          periodStart,
          periodEnd,
          bonuses: Math.max(0, Number(bonuses) || 0),
          incentives: Math.max(0, Number(incentives) || 0),
          notes: notes.trim(),
        })
      } else {
        if (!membershipId) {
          setError('Select an employee.')
          setSubmitting(false)
          return
        }
        await onSubmit({
          mode: 'single',
          membershipId,
          periodType,
          periodLabel: periodLabel.trim(),
          periodStart,
          periodEnd,
          currency,
          basicSalary: Math.max(0, Number(basicSalary) || 0),
          allowances: Math.max(0, Number(allowances) || 0),
          bonuses: Math.max(0, Number(bonuses) || 0),
          incentives: Math.max(0, Number(incentives) || 0),
          deductions: Math.max(0, Number(deductions) || 0),
          taxRatePct: Math.min(60, Math.max(0, Number(taxRatePct) || 0)),
          paymentMethod,
          notes: notes.trim(),
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save payroll run.')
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

      {!editing ? (
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/50 p-1">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={
              mode === 'single'
                ? 'h-9 rounded-lg bg-card text-xs font-semibold text-primary shadow-(--shadow-card)'
                : 'h-9 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground'
            }
          >
            Single Employee Slip
          </button>
          <button
            type="button"
            onClick={() => setMode('batch')}
            className={
              mode === 'batch'
                ? 'h-9 rounded-lg bg-card text-xs font-semibold text-primary shadow-(--shadow-card)'
                : 'h-9 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground'
            }
          >
            Batch Run ({matchingConfiguredCount})
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pr-ptype" className={fieldLabel}>
            Period Type
          </label>
          <Select value={periodType} onValueChange={(v) => v && handlePeriodTypeChange(v as PayrollPeriodType)}>
            <SelectTrigger id="pr-ptype" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pr-label" className={fieldLabel}>
            Period Label
          </label>
          <input
            id="pr-label"
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            placeholder="e.g. Dec 2026"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pr-start" className={fieldLabel}>
            Period Start
          </label>
          <input
            id="pr-start"
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pr-end" className={fieldLabel}>
            Period End
          </label>
          <input
            id="pr-end"
            type="date"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      {!editing && mode === 'batch' ? (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-secondary/40 p-4">
          <p className="text-xs leading-relaxed text-foreground">
            Generates draft payroll slips for <strong>{matchingConfiguredCount}</strong> team member(s) with configured{' '}
            <strong>{periodType}</strong> salary profiles. Duplicate slips for the same period are skipped automatically.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-b-bonus" className={fieldLabel}>
                Shared Bonus (optional)
              </label>
              <input
                id="pr-b-bonus"
                type="number"
                min="0"
                step="0.01"
                value={bonuses}
                onChange={(e) => setBonuses(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-b-inc" className={fieldLabel}>
                Shared Incentive (optional)
              </label>
              <input
                id="pr-b-inc"
                type="number"
                min="0"
                step="0.01"
                value={incentives}
                onChange={(e) => setIncentives(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          {!editing ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label htmlFor="pr-emp" className={fieldLabel}>
                  Employee (from Team directory)
                </label>
                <Select value={membershipId} onValueChange={(v) => v && handleEmployeeChange(v)}>
                  <SelectTrigger id="pr-emp" className="h-10! w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {salaries.map((s) => (
                      <SelectItem key={s.membershipId} value={s.membershipId}>
                        {s.employeeName} · {s.department}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pr-curr" className={fieldLabel}>
                  Currency
                </label>
                <Select value={currency} onValueChange={(v) => v && setCurrency(v as PayrollCurrency)}>
                  <SelectTrigger id="pr-curr" className="h-10! w-full bg-card">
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
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-basic" className={fieldLabel}>
                Basic Salary
              </label>
              <input
                id="pr-basic"
                type="number"
                min="0"
                step="0.01"
                value={basicSalary}
                onChange={(e) => setBasicSalary(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-allow" className={fieldLabel}>
                Allowances
              </label>
              <input
                id="pr-allow"
                type="number"
                min="0"
                step="0.01"
                value={allowances}
                onChange={(e) => setAllowances(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-bonus" className={fieldLabel}>
                Bonuses
              </label>
              <input
                id="pr-bonus"
                type="number"
                min="0"
                step="0.01"
                value={bonuses}
                onChange={(e) => setBonuses(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-inc" className={fieldLabel}>
                Incentives
              </label>
              <input
                id="pr-inc"
                type="number"
                min="0"
                step="0.01"
                value={incentives}
                onChange={(e) => setIncentives(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-ded" className={fieldLabel}>
                Deductions
              </label>
              <input
                id="pr-ded"
                type="number"
                min="0"
                step="0.01"
                value={deductions}
                onChange={(e) => setDeductions(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pr-tax" className={fieldLabel}>
                Tax Rate (%)
              </label>
              <input
                id="pr-tax"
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

          <div className="flex flex-col gap-1.5 sm:max-w-[240px]">
            <label htmlFor="pr-method" className={fieldLabel}>
              Payment Method
            </label>
            <Select value={paymentMethod} onValueChange={(v) => v && setPaymentMethod(v as PayrollPaymentMethod)}>
              <SelectTrigger id="pr-method" className="h-10! w-full bg-card">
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

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-primary/20 bg-secondary/50 p-3.5 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-muted-foreground">Gross Salary</p>
              <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                {formatPayrollMoney(preview.grossSalary, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Tax ({preview.taxRatePct}%)</p>
              <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                −{formatPayrollMoney(preview.taxAmount, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Total Ded.</p>
              <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                −{formatPayrollMoney(preview.totalDeductions, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground">Net Pay</p>
              <p className="font-mono text-sm font-bold text-primary tabular-nums">
                {formatPayrollMoney(preview.netSalary, currency)}
              </p>
            </div>
          </div>
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="pr-notes" className={fieldLabel}>
          Notes
        </label>
        <textarea
          id="pr-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional note printed on payslip…"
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
          disabled={submitting || (!editing && mode === 'batch' && matchingConfiguredCount === 0)}
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {submitting
            ? 'Processing…'
            : editing
              ? 'Save changes'
              : mode === 'batch'
                ? 'Generate batch payroll'
                : 'Create payslip'}
        </button>
      </DialogFooter>
    </form>
  )
}

export function PayrollRunDialog({
  open,
  onOpenChange,
  salaries,
  editing,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  salaries: SalaryProfileItem[]
  editing: PayrollRecordItem | null
  onSubmit: (payload: PayrollRunPayload) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.payslipNumber}` : 'Run payroll'}</DialogTitle>
          <DialogDescription>
            Calculate gross salary, allowances, bonuses, incentives, deductions, taxes and net pay directly in MongoDB.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <PayrollRunForm
            key={editing?.id || 'new'}
            salaries={salaries}
            editing={editing}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (payload) => {
              await onSubmit(payload)
              onOpenChange(false)
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
