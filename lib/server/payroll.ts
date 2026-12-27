import type mongoose from 'mongoose'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { PayrollRecordModel, type PayrollRecordDoc } from '@/lib/models/payroll-record'
import {
  calculatePayrollTotals,
  type PayrollCurrency,
  type PayrollPaymentMethod,
  type PayrollPeriodType,
  type PayrollRecordItem,
  type SalaryProfileItem,
} from '@/lib/payroll-data'

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export { calculatePayrollTotals }

export async function generateNextPayslipNumber(
  workspaceId: mongoose.Types.ObjectId | string,
  year: number,
) {
  const prefix = `PAY-${year}-`
  const existing = await PayrollRecordModel.find({
    workspaceId,
    payslipNumber: { $regex: `^${prefix}` },
  })
    .select('payslipNumber')
    .lean()

  let maxNum = 0
  for (const row of existing) {
    const suffix = Number(String(row.payslipNumber).replace(prefix, ''))
    if (Number.isFinite(suffix) && suffix > maxNum) {
      maxNum = suffix
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`
}

export function serializeSalaryProfile(
  member: {
    _id: mongoose.Types.ObjectId
    name: string
    email: string
    initials: string
    department?: string
    jobTitle?: string
    status?: string
  },
  profile?: {
    _id: mongoose.Types.ObjectId
    payFrequency?: string
    currency?: string
    basicSalary?: number
    allowances?: number
    defaultDeductions?: number
    taxRatePct?: number
    paymentMethod?: string
    bankAccountLast4?: string
    effectiveDate?: string
    notes?: string
  } | null,
): SalaryProfileItem {
  const basicSalary = Number(profile?.basicSalary ?? 0)
  const allowances = Number(profile?.allowances ?? 0)
  const defaultDeductions = Number(profile?.defaultDeductions ?? 0)
  const taxRatePct = Number(profile?.taxRatePct ?? 0)
  const totals = calculatePayrollTotals({
    basicSalary,
    allowances,
    deductions: defaultDeductions,
    taxRatePct,
  })

  return {
    membershipId: member._id.toString(),
    employeeName: member.name,
    employeeEmail: member.email,
    employeeInitials: member.initials,
    department: member.department || 'Operations',
    jobTitle: member.jobTitle || 'Team Member',
    memberStatus: member.status || 'Active',
    configured: Boolean(profile),
    profileId: profile?._id ? profile._id.toString() : null,
    payFrequency: (profile?.payFrequency === 'weekly' ? 'weekly' : 'monthly') as PayrollPeriodType,
    currency: (['USD', 'EUR', 'GBP'].includes(String(profile?.currency))
      ? profile?.currency
      : 'USD') as PayrollCurrency,
    basicSalary,
    allowances,
    defaultDeductions,
    taxRatePct,
    paymentMethod: (profile?.paymentMethod || 'Bank Transfer') as PayrollPaymentMethod,
    bankAccountLast4: profile?.bankAccountLast4 || '',
    effectiveDate: profile?.effectiveDate || '',
    notes: profile?.notes || '',
    estimatedNet: totals.netSalary,
  }
}

export function serializePayrollRecord(
  doc: Omit<PayrollRecordDoc, 'createdAt' | 'updatedAt'> & { createdAt?: Date; updatedAt?: Date },
): PayrollRecordItem {
  return {
    id: doc._id.toString(),
    payslipNumber: doc.payslipNumber,
    membershipId: doc.membershipId.toString(),
    employeeName: doc.employeeName,
    employeeEmail: doc.employeeEmail,
    employeeInitials: doc.employeeInitials || 'TM',
    department: doc.department || 'Operations',
    jobTitle: doc.jobTitle || 'Team Member',
    periodType: doc.periodType as PayrollPeriodType,
    periodLabel: doc.periodLabel,
    periodStart: doc.periodStart,
    periodEnd: doc.periodEnd,
    currency: (doc.currency || 'USD') as PayrollCurrency,
    basicSalary: Number(doc.basicSalary || 0),
    allowances: Number(doc.allowances || 0),
    bonuses: Number(doc.bonuses || 0),
    incentives: Number(doc.incentives || 0),
    grossSalary: Number(doc.grossSalary || 0),
    deductions: Number(doc.deductions || 0),
    taxRatePct: Number(doc.taxRatePct || 0),
    taxAmount: Number(doc.taxAmount || 0),
    totalDeductions: Number(doc.totalDeductions || 0),
    netSalary: Number(doc.netSalary || 0),
    approvalStatus: doc.approvalStatus as 'draft' | 'approved',
    approvedByName: doc.approvedByName || '',
    approvedAt: doc.approvedAt || '',
    paymentStatus: doc.paymentStatus as 'pending' | 'paid' | 'failed',
    paymentMethod: (doc.paymentMethod || 'Bank Transfer') as PayrollPaymentMethod,
    paidDate: doc.paidDate || '',
    paymentReference: doc.paymentReference || '',
    failureReason: doc.failureReason || '',
    financeTransactionId: doc.financeTransactionId ? doc.financeTransactionId.toString() : '',
    notes: doc.notes || '',
    createdByName: doc.createdByName || 'Admin',
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : '',
  }
}

export async function syncPayrollFinanceTransaction({
  record,
  actorId,
  actorName,
}: {
  record: {
    _id: mongoose.Types.ObjectId
    workspaceId: mongoose.Types.ObjectId
    payslipNumber: string
    employeeName: string
    periodLabel: string
    netSalary: number
    currency: string
    paymentStatus: string
    paymentMethod?: string
    paidDate?: string
    periodEnd: string
    financeTransactionId?: mongoose.Types.ObjectId | null
    save: () => Promise<unknown>
  }
  actorId: mongoose.Types.ObjectId
  actorName: string
}) {
  if (record.paymentStatus === 'paid') {
    const txDate = record.paidDate || new Date().toISOString().slice(0, 10)
    const txPayload = {
      type: 'expense' as const,
      title: `Payroll · ${record.employeeName} (${record.periodLabel})`,
      category: 'Payroll & Contractors',
      amount: record.netSalary,
      currency: (['USD', 'EUR', 'GBP'].includes(record.currency) ? record.currency : 'USD') as
        | 'USD'
        | 'EUR'
        | 'GBP',
      date: txDate,
      status: 'completed' as const,
      paymentMethod: (record.paymentMethod || 'Bank Transfer') as PayrollPaymentMethod,
      vendorOrClient: record.employeeName,
      reference: record.payslipNumber,
      notes: `Auto-synced from Payroll run ${record.payslipNumber}`,
    }

    if (record.financeTransactionId) {
      await FinanceTransactionModel.updateOne(
        { _id: record.financeTransactionId, workspaceId: record.workspaceId },
        { $set: txPayload },
      )
    } else {
      const existing = await FinanceTransactionModel.findOne({
        workspaceId: record.workspaceId,
        type: 'expense',
        reference: record.payslipNumber,
      })
      if (existing) {
        await FinanceTransactionModel.updateOne({ _id: existing._id }, { $set: txPayload })
        record.financeTransactionId = existing._id
      } else {
        const createdTx = await FinanceTransactionModel.create({
          workspaceId: record.workspaceId,
          ...txPayload,
          createdById: actorId,
          createdByName: actorName,
        })
        record.financeTransactionId = createdTx._id
      }
      await record.save()
    }
  } else if (record.financeTransactionId) {
    await FinanceTransactionModel.updateOne(
      { _id: record.financeTransactionId, workspaceId: record.workspaceId },
      { $set: { status: record.paymentStatus === 'failed' ? 'cancelled' : 'pending' } },
    )
  }
}
