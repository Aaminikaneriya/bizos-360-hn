export const invoiceStatuses = [
  'draft',
  'sent',
  'pending',
  'partially_paid',
  'paid',
  'overdue',
  'cancelled',
] as const
export type InvoiceStatus = (typeof invoiceStatuses)[number]

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  pending: 'Pending',
  partially_paid: 'Partially Paid',
  paid: 'Paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
}

export const currencies = ['USD', 'EUR', 'GBP'] as const
export type CurrencyCode = (typeof currencies)[number]

export const paymentMethods = ['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other'] as const
export type InvoicePaymentMethod = (typeof paymentMethods)[number]

export const paymentTermsOptions = [
  'Due on Receipt',
  'Net 7',
  'Net 14',
  'Net 15',
  'Net 30',
  'Net 45',
  'Net 60',
] as const

export type InvoiceLineItem = {
  id: string
  description: string
  quantity: number
  unitPrice: number
  taxRate?: number
}

export type InvoicePaymentEntry = {
  id: string
  amount: number
  date: string
  method: InvoicePaymentMethod
  reference: string
  notes?: string
  recordedByName?: string
  financeTransactionId?: string
}

export type PaymentEvent = {
  id: string
  label: string
  date: string
  method?: string
}

export type InvoiceRecord = {
  id: string
  number: string
  clientId?: string
  clientCompany: string
  clientContact: string
  clientEmail: string
  project: string
  issueDate: string
  dueDate: string
  paymentTerms?: string
  paidDate?: string
  status: InvoiceStatus
  currency: CurrencyCode
  taxRate: number
  discountAmount?: number
  subtotal?: number
  taxAmount?: number
  total?: number
  amountPaid?: number
  balanceDue?: number
  items: InvoiceLineItem[]
  payments?: InvoicePaymentEntry[]
  notes: string
  events: PaymentEvent[]
  reminderSentAt?: string
  shareToken?: string
}

export type InvoiceSummaryPayload = {
  year: number
  summary: {
    totalInvoiced: number
    totalPaid: number
    pendingAmount: number
    overdueAmount: number
    overdueCount: number
    draftCount: number
    paidCount: number
    partiallyPaidCount: number
    collectionRate: number
  }
  monthlyRevenue: { month: string; billed: number; collected: number }[]
  recentPayments: {
    id: string
    invoiceId: string
    invoiceNumber: string
    clientCompany: string
    currency: CurrencyCode
    amount: number
    date: string
    method: string
    reference: string
  }[]
}

export function roundMoney(n: number) {
  return Math.round((Number(n) || 0) * 100) / 100
}

export function calculateInvoiceAmounts({
  items,
  taxRate = 0,
  discountAmount = 0,
}: {
  items: { quantity: number; unitPrice: number; taxRate?: number }[]
  taxRate?: number
  discountAmount?: number
}) {
  let subtotal = 0
  let lineTax = 0
  let hasLineTax = false

  for (const item of items) {
    const lineBase = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)
    subtotal += lineBase
    if (typeof item.taxRate === 'number' && item.taxRate > 0) {
      hasLineTax = true
      lineTax += lineBase * (item.taxRate / 100)
    }
  }

  subtotal = roundMoney(subtotal)
  const cleanDiscount = Math.min(subtotal, Math.max(0, roundMoney(discountAmount)))
  const taxableBase = Math.max(0, subtotal - cleanDiscount)

  // If line items specify individual tax rates, scale proportionally after discount; otherwise use invoice-level taxRate.
  const taxAmount = hasLineTax
    ? roundMoney(subtotal > 0 ? lineTax * (taxableBase / subtotal) : 0)
    : roundMoney(taxableBase * (Math.max(0, Number(taxRate) || 0) / 100))

  const total = roundMoney(taxableBase + taxAmount)
  return { subtotal, discountAmount: cleanDiscount, taxAmount, total }
}

export function invoiceSubtotal(inv: Pick<InvoiceRecord, 'items'>) {
  return roundMoney(inv.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0))
}

export function invoiceTotal(inv: Pick<InvoiceRecord, 'items' | 'taxRate' | 'discountAmount'>) {
  return calculateInvoiceAmounts({
    items: inv.items,
    taxRate: inv.taxRate,
    discountAmount: inv.discountAmount ?? 0,
  }).total
}

export function formatMoney(amount: number, currency: CurrencyCode = 'USD', compact = false) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: compact ? 1 : 2,
    notation: compact ? 'compact' : 'standard',
  }).format(amount)
}
