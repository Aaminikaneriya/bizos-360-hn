import { z } from 'zod'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { MembershipModel } from '@/lib/models/membership'
import { PayrollRecordModel } from '@/lib/models/payroll-record'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification } from '@/lib/server/notifications'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  calculatePayrollTotals,
  serializePayrollRecord,
  syncPayrollFinanceTransaction,
} from '@/lib/server/payroll'

const patchPayrollSchema = z.object({
  periodLabel: z.string().trim().min(2).max(60).optional(),
  periodStart: z.string().regex(ISO_DATE_RE).optional(),
  periodEnd: z.string().regex(ISO_DATE_RE).optional(),
  currency: z.enum(['USD', 'EUR', 'GBP']).optional(),
  basicSalary: z.number().min(0).max(10_000_000).optional(),
  allowances: z.number().min(0).max(10_000_000).optional(),
  bonuses: z.number().min(0).max(10_000_000).optional(),
  incentives: z.number().min(0).max(10_000_000).optional(),
  deductions: z.number().min(0).max(10_000_000).optional(),
  taxRatePct: z.number().min(0).max(60).optional(),
  paymentMethod: z.enum(['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other']).optional(),
  paymentReference: z.string().trim().max(80).optional(),
  failureReason: z.string().trim().max(300).optional(),
  paidDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional(),
  action: z.enum(['approve', 'reopen', 'mark_paid', 'mark_failed', 'mark_pending']).optional(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'payroll record')

    const record = await PayrollRecordModel.findOne({ _id: objId, workspaceId: ctx.workspace._id }).lean()
    if (!record) throw new ApiError('Payroll record not found.', 404)

    if (
      ctx.membership.role === 'Employee' &&
      record.membershipId.toString() !== ctx.membership._id.toString()
    ) {
      throw new ApiError('You can only view your own payslips.', 403)
    }

    return ok({ record: serializePayrollRecord(record) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'payroll record')
    const parsed = patchPayrollSchema.parse(await request.json())

    const record = await PayrollRecordModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })
    if (!record) throw new ApiError('Payroll record not found.', 404)

    const isAdmin = ['Owner', 'Admin'].includes(ctx.membership.role)
    if (parsed.action && !isAdmin) {
      throw new ApiError('Only Workspace Owners or Admins can approve or change payment status.', 403)
    }

    const editingAmounts =
      parsed.basicSalary !== undefined ||
      parsed.allowances !== undefined ||
      parsed.bonuses !== undefined ||
      parsed.incentives !== undefined ||
      parsed.deductions !== undefined ||
      parsed.taxRatePct !== undefined

    if (editingAmounts && record.paymentStatus === 'paid' && !isAdmin) {
      throw new ApiError('Paid payroll records can only be adjusted by an Owner or Admin.', 403)
    }

    if (parsed.periodLabel !== undefined) record.periodLabel = parsed.periodLabel
    if (parsed.periodStart !== undefined) record.periodStart = parsed.periodStart
    if (parsed.periodEnd !== undefined) record.periodEnd = parsed.periodEnd
    if (parsed.currency !== undefined) record.currency = parsed.currency
    if (parsed.paymentMethod !== undefined) record.paymentMethod = parsed.paymentMethod
    if (parsed.paymentReference !== undefined) record.paymentReference = parsed.paymentReference
    if (parsed.failureReason !== undefined) record.failureReason = parsed.failureReason
    if (parsed.paidDate !== undefined) record.paidDate = parsed.paidDate
    if (parsed.notes !== undefined) record.notes = parsed.notes

    if (record.periodEnd < record.periodStart) {
      throw new ApiError('Period end date must be on or after start date.', 400)
    }

    if (editingAmounts) {
      const totals = calculatePayrollTotals({
        basicSalary: parsed.basicSalary ?? record.basicSalary,
        allowances: parsed.allowances ?? record.allowances,
        bonuses: parsed.bonuses ?? record.bonuses,
        incentives: parsed.incentives ?? record.incentives,
        deductions: parsed.deductions ?? record.deductions,
        taxRatePct: parsed.taxRatePct ?? record.taxRatePct,
      })
      record.basicSalary = totals.basicSalary
      record.allowances = totals.allowances
      record.bonuses = totals.bonuses
      record.incentives = totals.incentives
      record.grossSalary = totals.grossSalary
      record.deductions = totals.deductions
      record.taxRatePct = totals.taxRatePct
      record.taxAmount = totals.taxAmount
      record.totalDeductions = totals.totalDeductions
      record.netSalary = totals.netSalary
    }

    const todayIso = new Date().toISOString().slice(0, 10)
    let actionLabel = 'updated payroll slip'

    if (parsed.action === 'approve') {
      record.approvalStatus = 'approved'
      record.approvedById = ctx.user._id
      record.approvedByName = ctx.user.name
      record.approvedAt = todayIso
      actionLabel = 'approved payroll slip'
    } else if (parsed.action === 'reopen') {
      if (record.paymentStatus === 'paid') {
        throw new ApiError('Set payment status back to pending before reopening approval.', 400)
      }
      record.approvalStatus = 'draft'
      actionLabel = 'reopened payroll slip'
    } else if (parsed.action === 'mark_paid') {
      if (record.approvalStatus !== 'approved') {
        record.approvalStatus = 'approved'
        record.approvedById = ctx.user._id
        record.approvedByName = ctx.user.name
        record.approvedAt = todayIso
      }
      record.paymentStatus = 'paid'
      record.paidDate = parsed.paidDate || todayIso
      record.failureReason = ''
      actionLabel = 'marked payroll paid'
    } else if (parsed.action === 'mark_failed') {
      record.paymentStatus = 'failed'
      record.failureReason = parsed.failureReason || 'Payment failed — retry required.'
      actionLabel = 'marked payroll failed'
    } else if (parsed.action === 'mark_pending') {
      record.paymentStatus = 'pending'
      record.paidDate = ''
      record.failureReason = ''
      actionLabel = 'reset payroll payment to pending'
    }

    await record.save()

    await syncPayrollFinanceTransaction({
      record,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: actionLabel,
      target: `${record.payslipNumber} · ${record.employeeName}`,
      type: 'payment',
    })

    if (parsed.action && ['approve', 'mark_paid', 'mark_failed'].includes(parsed.action)) {
      const empMember = await MembershipModel.findOne({
        _id: record.membershipId,
        workspaceId: ctx.workspace._id,
      })
        .select('userId')
        .lean()
      if (empMember?.userId) {
        const payTitle =
          parsed.action === 'mark_paid'
            ? `Salary Paid: ${record.periodLabel}`
            : parsed.action === 'mark_failed'
              ? `Payroll Payment Issue: ${record.periodLabel}`
              : `Payroll Approved: ${record.periodLabel}`
        void dispatchNotification({
          workspaceId: ctx.workspace._id,
          recipientUserIds: [empMember.userId],
          title: payTitle,
          detail: `Payslip ${record.payslipNumber} (${record.currency} ${record.netSalary}) status: ${record.paymentStatus}.`,
          href: '/payroll',
          category: 'payroll',
          priority: parsed.action === 'mark_failed' ? 'high' : 'normal',
          eventType: `payroll_${parsed.action}`,
          sendEmail: true,
          excludeUserId: ctx.user._id,
        })
      }
    }

    return ok({ record: serializePayrollRecord(record.toObject()) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'payroll record')

    const deleted = await PayrollRecordModel.findOneAndDelete({
      _id: objId,
      workspaceId: ctx.workspace._id,
    })
    if (!deleted) throw new ApiError('Payroll record not found.', 404)

    if (deleted.financeTransactionId) {
      await FinanceTransactionModel.deleteOne({
        _id: deleted.financeTransactionId,
        workspaceId: ctx.workspace._id,
      })
    }

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted payroll slip',
      target: `${deleted.payslipNumber} · ${deleted.employeeName}`,
      type: 'payment',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
