'use client'

import { CheckCircle2, Download, Pencil, RotateCcw, Trash2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatPayrollMoney, type PayrollRecordItem } from '@/lib/payroll-data'
import { cn } from '@/lib/utils'

const payStatusBadge = {
  paid: 'bg-secondary text-primary',
  pending: 'bg-gold-soft text-gold-foreground',
  failed: 'bg-destructive/10 text-destructive',
}

export function PayrollDetailSheet({
  record,
  canManage,
  isAdmin,
  onClose,
  onEdit,
  onAction,
  onDelete,
}: {
  record: PayrollRecordItem | null
  canManage: boolean
  isAdmin: boolean
  onClose: () => void
  onEdit: (rec: PayrollRecordItem) => void
  onAction: (
    id: string,
    action: 'approve' | 'reopen' | 'mark_paid' | 'mark_failed' | 'mark_pending',
    extra?: { paymentReference?: string; failureReason?: string },
  ) => Promise<void>
  onDelete: (rec: PayrollRecordItem) => void
}) {
  const [payRef, setPayRef] = useState('')
  const [failReason, setFailReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function runAction(action: 'approve' | 'reopen' | 'mark_paid' | 'mark_failed' | 'mark_pending') {
    if (!record) return
    setBusy(true)
    try {
      await onAction(record.id, action, {
        paymentReference: payRef.trim() || undefined,
        failureReason: failReason.trim() || undefined,
      })
      setPayRef('')
      setFailReason('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={Boolean(record)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        {record ? (
          <div className="flex flex-col gap-5 p-6">
            <SheetHeader className="p-0 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-primary">{record.payslipNumber}</span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold capitalize text-foreground">
                    {record.approvalStatus}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize',
                      payStatusBadge[record.paymentStatus],
                    )}
                  >
                    {record.paymentStatus}
                  </span>
                </div>
              </div>
              <SheetTitle className="mt-1 text-xl font-semibold">{record.employeeName}</SheetTitle>
              <SheetDescription>
                {record.jobTitle} · {record.department} · {record.periodLabel} ({record.periodStart} to {record.periodEnd})
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 text-sm">
              <p className="font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Earnings Breakdown
              </p>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Basic Salary</span>
                <span className="font-mono tabular-nums">{formatPayrollMoney(record.basicSalary, record.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Allowances</span>
                <span className="font-mono tabular-nums">{formatPayrollMoney(record.allowances, record.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Bonuses</span>
                <span className="font-mono tabular-nums">{formatPayrollMoney(record.bonuses, record.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Incentives</span>
                <span className="font-mono tabular-nums">{formatPayrollMoney(record.incentives, record.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-semibold">
                <span>Gross Salary</span>
                <span className="font-mono tabular-nums">{formatPayrollMoney(record.grossSalary, record.currency)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 text-sm">
              <p className="font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Deductions &amp; Taxes
              </p>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Standard Deductions</span>
                <span className="font-mono tabular-nums">−{formatPayrollMoney(record.deductions, record.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Income Tax ({record.taxRatePct}%)</span>
                <span className="font-mono tabular-nums">−{formatPayrollMoney(record.taxAmount, record.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-semibold">
                <span>Total Deductions</span>
                <span className="font-mono tabular-nums">−{formatPayrollMoney(record.totalDeductions, record.currency)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-primary/25 bg-secondary p-5">
              <div>
                <p className="text-xs font-semibold text-primary uppercase">Net Salary</p>
                <p className="text-xs text-muted-foreground">
                  {record.paymentMethod}
                  {record.paidDate ? ` · Paid ${record.paidDate}` : ''}
                </p>
              </div>
              <span className="font-mono text-2xl font-bold text-primary tabular-nums">
                {formatPayrollMoney(record.netSalary, record.currency)}
              </span>
            </div>

            {record.failureReason ? (
              <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                Failure reason: {record.failureReason}
              </p>
            ) : null}

            {record.approvedByName ? (
              <p className="text-xs text-muted-foreground">
                Approved by <strong className="text-foreground">{record.approvedByName}</strong>
                {record.approvedAt ? ` on ${record.approvedAt}` : ''}
                {record.paymentReference ? ` · Ref: ${record.paymentReference}` : ''}
              </p>
            ) : null}

            {record.notes ? (
              <p className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                {record.notes}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <a
                href={`/api/payroll/records/${record.id}/pdf`}
                download={`${record.payslipNumber}.pdf`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Download className="size-3.5" />
                Download PDF Payslip
              </a>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => onEdit(record)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  <Pencil className="size-3.5" />
                  Edit
                </button>
              ) : null}
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => onDelete(record)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 text-xs font-semibold text-destructive hover:bg-destructive hover:text-white"
                >
                  <Trash2 className="size-3.5" />
                  Delete
                </button>
              ) : null}
            </div>

            {isAdmin ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-muted/30 p-4">
                <p className="text-xs font-semibold text-foreground">Approval &amp; Payment Controls</p>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Payment ref (optional)"
                    className="h-9 rounded-lg border border-border bg-card px-3 text-xs text-foreground"
                  />
                  <input
                    value={failReason}
                    onChange={(e) => setFailReason(e.target.value)}
                    placeholder="Failure reason (if failed)"
                    className="h-9 rounded-lg border border-border bg-card px-3 text-xs text-foreground"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {record.approvalStatus === 'draft' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction('approve')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/30 bg-secondary px-3 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                    >
                      <CheckCircle2 className="size-3.5" />
                      Approve Slip
                    </button>
                  ) : record.paymentStatus !== 'paid' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction('reopen')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                    >
                      <RotateCcw className="size-3.5" />
                      Reopen Draft
                    </button>
                  ) : null}

                  {record.paymentStatus !== 'paid' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction('mark_paid')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      <CheckCircle2 className="size-3.5" />
                      Mark Paid
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction('mark_pending')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                    >
                      <RotateCcw className="size-3.5" />
                      Reset to Pending
                    </button>
                  )}

                  {record.paymentStatus !== 'failed' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runAction('mark_failed')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 text-xs font-semibold text-destructive hover:bg-destructive hover:text-white disabled:opacity-50"
                    >
                      <XCircle className="size-3.5" />
                      Mark Failed
                    </button>
                  ) : null}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Marking a payslip Paid automatically syncs the expense into Finance under &ldquo;Payroll &amp; Contractors&rdquo;.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
