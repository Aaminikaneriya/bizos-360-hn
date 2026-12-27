export type TransactionType = 'income' | 'expense'
export type TransactionStatus = 'completed' | 'pending' | 'cancelled'
export type FinanceCurrency = 'USD' | 'EUR' | 'GBP'
export type PaymentMethod = 'Bank Transfer' | 'Card' | 'ACH' | 'Wire' | 'Cash' | 'Other'
export type BudgetPeriod = 'monthly' | 'quarterly' | 'yearly'

export const EXPENSE_CATEGORIES = [
  'Software & SaaS',
  'Payroll & Contractors',
  'Office & Operations',
  'Marketing & Ads',
  'Travel & Events',
  'Legal & Accounting',
  'Equipment',
  'Taxes & Fees',
  'Other',
] as const

export const INCOME_CATEGORIES = [
  'Client Retainer',
  'Project Milestone',
  'Consulting Fee',
  'Product Revenue',
  'Refund / Adjustment',
  'Other',
] as const

export const ALL_FINANCE_CATEGORIES = Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]))

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Bank Transfer',
  'Card',
  'ACH',
  'Wire',
  'Cash',
  'Other',
]

export const FINANCE_CURRENCIES: FinanceCurrency[] = ['USD', 'EUR', 'GBP']

export const BUDGET_PERIODS: { value: BudgetPeriod; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
]

export type FinanceTransaction = {
  id: string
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
  projectName: string
  notes: string
  createdByName: string
  createdAt: string
}

export type FinanceBudget = {
  id: string
  name: string
  category: string
  period: BudgetPeriod
  year: number
  month: number | null
  quarter: number | null
  amountLimit: number
  currency: FinanceCurrency
  notes: string
  spent: number
  remaining: number
  utilizationPct: number
  overBudget: boolean
}

export type FinanceSummaryPayload = {
  year: number
  availableYears: number[]
  summary: {
    totalRevenue: number
    invoiceRevenue: number
    manualIncome: number
    totalExpenses: number
    netProfit: number
    profitMargin: number
    pendingExpenses: number
    pendingIncome: number
    transactionCount: number
  }
  monthlySeries: {
    month: string
    monthIndex: number
    revenue: number
    expenses: number
    net: number
  }[]
  yearlySeries: {
    year: number
    revenue: number
    expenses: number
    net: number
  }[]
  categoryBreakdown: {
    category: string
    amount: number
    share: number
    count: number
  }[]
  budgets: FinanceBudget[]
}

export function formatFinanceMoney(amount: number, currency: string = 'USD', compact = false) {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: compact ? 1 : 0,
      notation: compact && Math.abs(amount) >= 1000 ? 'compact' : 'standard',
    }).format(amount)
  } catch {
    return `$${Math.round(amount).toLocaleString()}`
  }
}
