import type mongoose from 'mongoose'
import {
  calculateInvoiceAmounts,
  roundMoney,
  type CurrencyCode,
  type InvoicePaymentMethod,
  type InvoiceRecord,
  type InvoiceStatus,
} from '@/lib/invoices-data'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { InvoiceModel, type InvoiceDoc } from '@/lib/models/invoice'

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export async function generateNextInvoiceNumber(workspaceId: mongoose.Types.ObjectId | string) {
  const existing = await InvoiceModel.find({ workspaceId }).select('number').lean()
  let maxNum = 2419
  for (const row of existing) {
    const m = /^INV-(\d+)$/i.exec(String(row.number || ''))
    if (m) {
      const n = Number(m[1])
      if (Number.isFinite(n) && n > maxNum) maxNum = n
    }
  }
  return `INV-${maxNum + 1}`
}

export function deriveInvoiceStatus({
  currentStatus,
  total,
  amountPaid,
  dueDate,
  todayIso = new Date().toISOString().slice(0, 10),
}: {
  currentStatus: InvoiceStatus
  total: number
  amountPaid: number
  dueDate: string
  todayIso?: string
}): InvoiceStatus {
  if (currentStatus === 'cancelled') return 'cancelled'
  if (total > 0 && amountPaid >= total) return 'paid'
  if (amountPaid > 0 && amountPaid < total) {
    return dueDate && dueDate < todayIso ? 'overdue' : 'partially_paid'
  }
  if (currentStatus === 'draft') return 'draft'
  if (dueDate && dueDate < todayIso) return 'overdue'
  return currentStatus === 'sent' ? 'sent' : 'pending'
}

export function recalculateInvoiceTotals(inv: InvoiceDoc, todayIso = new Date().toISOString().slice(0, 10)) {
  const amounts = calculateInvoiceAmounts({
    items: inv.items || [],
    taxRate: inv.taxRate || 0,
    discountAmount: inv.discountAmount || 0,
  })
  const paidSum = roundMoney((inv.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0))
  const effectivePaid = inv.status === 'paid' && paidSum === 0 ? amounts.total : paidSum
  const balanceDue = Math.max(0, roundMoney(amounts.total - effectivePaid))

  inv.subtotal = amounts.subtotal
  inv.discountAmount = amounts.discountAmount
  inv.taxAmount = amounts.taxAmount
  inv.total = amounts.total
  inv.amountPaid = effectivePaid
  inv.balanceDue = balanceDue

  if (inv.status !== 'cancelled') {
    const nextStatus = deriveInvoiceStatus({
      currentStatus: inv.status,
      total: amounts.total,
      amountPaid: paidSum,
      dueDate: inv.dueDate,
      todayIso,
    })
    if (inv.status === 'paid' && paidSum === 0) {
      // Allow explicit mark-as-paid invoices with no child payment entries to stay paid
      inv.status = 'paid'
    } else {
      inv.status = nextStatus
    }
  }
}

export function serializeInvoice(
  inv: Omit<InvoiceDoc, 'createdAt' | 'updatedAt'> & { createdAt?: Date; updatedAt?: Date },
  options?: { includeShareToken?: boolean; todayIso?: string },
): InvoiceRecord {
  const todayIso = options?.todayIso ?? new Date().toISOString().slice(0, 10)
  const amounts = calculateInvoiceAmounts({
    items: inv.items || [],
    taxRate: inv.taxRate || 0,
    discountAmount: inv.discountAmount || 0,
  })
  const payments = Array.isArray(inv.payments) ? inv.payments : []
  const paidFromEntries = roundMoney(payments.reduce((s, p) => s + Number(p.amount || 0), 0))
  const amountPaid =
    payments.length > 0 ? paidFromEntries : inv.status === 'paid' ? amounts.total : Number(inv.amountPaid || 0)
  const balanceDue = Math.max(0, roundMoney(amounts.total - amountPaid))

  let status = inv.status as InvoiceStatus
  if (
    status !== 'cancelled' &&
    status !== 'draft' &&
    status !== 'paid' &&
    balanceDue > 0 &&
    inv.dueDate &&
    inv.dueDate < todayIso
  ) {
    status = 'overdue'
  }

  return {
    id: inv._id.toString(),
    number: inv.number,
    clientId: inv.clientId ? inv.clientId.toString() : undefined,
    clientCompany: inv.clientCompany,
    clientContact: inv.clientContact || '',
    clientEmail: inv.clientEmail,
    project: inv.projectName || 'General Retainer',
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    paymentTerms: inv.paymentTerms || 'Net 14',
    paidDate: inv.paidDate || undefined,
    status,
    currency: (inv.currency || 'USD') as CurrencyCode,
    taxRate: Number(inv.taxRate || 0),
    discountAmount: amounts.discountAmount,
    subtotal: amounts.subtotal,
    taxAmount: amounts.taxAmount,
    total: amounts.total,
    amountPaid,
    balanceDue,
    items: (inv.items || []).map((item) => ({
      id: item._id?.toString() || '',
      description: item.description,
      quantity: Number(item.quantity || 1),
      unitPrice: Number(item.unitPrice || 0),
      taxRate: Number(item.taxRate || 0),
    })),
    payments: payments.map((p) => ({
      id: p._id?.toString() || '',
      amount: Number(p.amount || 0),
      date: p.date,
      method: (p.method || 'Bank Transfer') as InvoicePaymentMethod,
      reference: p.reference || '',
      notes: p.notes || '',
      recordedByName: p.recordedByName || 'Team Member',
      financeTransactionId: p.financeTransactionId ? p.financeTransactionId.toString() : undefined,
    })),
    notes: inv.notes || '',
    events: (inv.events || []).map((ev) => ({
      id: ev._id?.toString() || '',
      label: ev.label,
      date: ev.date,
      method: ev.method || undefined,
    })),
    reminderSentAt: inv.reminderSentAt || undefined,
    ...(options?.includeShareToken && inv.shareToken ? { shareToken: inv.shareToken } : {}),
  }
}

export async function syncPaymentToFinance({
  workspaceId,
  invoiceNumber,
  clientCompany,
  projectName,
  currency,
  amount,
  date,
  method,
  externalReference,
  notes,
  actorId,
  actorName,
}: {
  workspaceId: mongoose.Types.ObjectId
  invoiceNumber: string
  clientCompany: string
  projectName: string
  currency: CurrencyCode
  amount: number
  date: string
  method: InvoicePaymentMethod
  externalReference?: string
  notes?: string
  actorId: mongoose.Types.ObjectId
  actorName: string
}) {
  // Using invoice.number as FinanceTransaction.reference guarantees Finance cashflow never double-counts this invoice!
  const tx = await FinanceTransactionModel.create({
    workspaceId,
    type: 'income',
    title: `Invoice Payment · ${invoiceNumber} (${clientCompany})`,
    category: 'Client Retainer',
    amount: roundMoney(amount),
    currency,
    date,
    status: 'completed',
    paymentMethod: method,
    vendorOrClient: clientCompany,
    reference: invoiceNumber,
    projectName: projectName || '',
    notes: [
      `Auto-synced from ${invoiceNumber}`,
      externalReference ? `Txn Ref: ${externalReference}` : '',
      notes || '',
    ]
      .filter(Boolean)
      .join(' · '),
    createdById: actorId,
    createdByName: actorName,
  })
  return tx._id
}
