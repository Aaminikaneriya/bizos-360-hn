export type PayrollPeriodType = 'monthly' | 'weekly'
export type PayrollApprovalStatus = 'draft' | 'approved'
export type PayrollPaymentStatus = 'pending' | 'paid' | 'failed'
export type PayrollCurrency = 'USD' | 'EUR' | 'GBP'
export type PayrollPaymentMethod = 'Bank Transfer' | 'Card' | 'ACH' | 'Wire' | 'Cash' | 'Other'

export const PAYROLL_CURRENCIES: PayrollCurrency[] = ['USD', 'EUR', 'GBP']
export const PAYROLL_PAYMENT_METHODS: PayrollPaymentMethod[] = [
  'Bank Transfer',
  'ACH',
  'Wire',
  'Card',
  'Cash',
  'Other',
]

export function roundMoney(value: number) {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100
}

export function calculatePayrollTotals(input: {
  basicSalary: number
  allowances?: number
  bonuses?: number
  incentives?: number
  deductions?: number
  taxRatePct?: number
}) {
  const basicSalary = Math.max(0, roundMoney(input.basicSalary))
  const allowances = Math.max(0, roundMoney(input.allowances ?? 0))
  const bonuses = Math.max(0, roundMoney(input.bonuses ?? 0))
  const incentives = Math.max(0, roundMoney(input.incentives ?? 0))
  const deductions = Math.max(0, roundMoney(input.deductions ?? 0))
  const taxRatePct = Math.min(60, Math.max(0, roundMoney(input.taxRatePct ?? 0)))

  const grossSalary = roundMoney(basicSalary + allowances + bonuses + incentives)
  const taxAmount = roundMoney(grossSalary * (taxRatePct / 100))
  const totalDeductions = roundMoney(deductions + taxAmount)
  const netSalary = Math.max(0, roundMoney(grossSalary - totalDeductions))

  return {
    basicSalary,
    allowances,
    bonuses,
    incentives,
    grossSalary,
    deductions,
    taxRatePct,
    taxAmount,
    totalDeductions,
    netSalary,
  }
}

export type SalaryProfileItem = {
  membershipId: string
  employeeName: string
  employeeEmail: string
  employeeInitials: string
  department: string
  jobTitle: string
  memberStatus: string
  configured: boolean
  profileId: string | null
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
  estimatedNet: number
}

export type PayrollRecordItem = {
  id: string
  payslipNumber: string
  membershipId: string
  employeeName: string
  employeeEmail: string
  employeeInitials: string
  department: string
  jobTitle: string
  periodType: PayrollPeriodType
  periodLabel: string
  periodStart: string
  periodEnd: string
  currency: PayrollCurrency
  basicSalary: number
  allowances: number
  bonuses: number
  incentives: number
  grossSalary: number
  deductions: number
  taxRatePct: number
  taxAmount: number
  totalDeductions: number
  netSalary: number
  approvalStatus: PayrollApprovalStatus
  approvedByName: string
  approvedAt: string
  paymentStatus: PayrollPaymentStatus
  paymentMethod: PayrollPaymentMethod
  paidDate: string
  paymentReference: string
  failureReason: string
  financeTransactionId: string
  notes: string
  createdByName: string
  createdAt: string
}

export type PayrollSummaryPayload = {
  year: number
  availableYears: number[]
  summary: {
    totalGross: number
    totalNet: number
    totalPaid: number
    totalPending: number
    totalFailed: number
    totalTaxAndDeductions: number
    draftCount: number
    approvedCount: number
    paidCount: number
    pendingCount: number
    failedCount: number
    configuredEmployees: number
    totalEmployees: number
  }
  monthlySeries: {
    month: string
    gross: number
    net: number
    paid: number
  }[]
  departmentBreakdown: {
    department: string
    gross: number
    net: number
    count: number
    share: number
  }[]
}

export function formatPayrollMoney(amount: number, currency: string = 'USD', compact = false) {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: compact ? 1 : 2,
      minimumFractionDigits: compact ? 0 : 0,
      notation: compact && Math.abs(amount) >= 1000 ? 'compact' : 'standard',
    }).format(amount)
  } catch {
    return `$${Math.round(amount).toLocaleString()}`
  }
}
