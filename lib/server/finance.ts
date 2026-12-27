import type mongoose from 'mongoose'

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function parseDateYearMonth(dateStr: string) {
  const m = /^(\d{4})-(\d{2})/.exec(dateStr || '')
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  if (!Number.isFinite(year) || month < 1 || month > 12) return null
  return { year, month }
}

export function serializeTransaction(doc: {
  _id: mongoose.Types.ObjectId
  type: string
  title: string
  category: string
  amount: number
  currency?: string
  date: string
  status: string
  paymentMethod?: string
  vendorOrClient?: string
  reference?: string
  projectId?: mongoose.Types.ObjectId | null
  projectName?: string
  notes?: string
  createdByName?: string
  createdAt?: Date
}) {
  return {
    id: doc._id.toString(),
    type: doc.type,
    title: doc.title,
    category: doc.category,
    amount: Number(doc.amount || 0),
    currency: doc.currency || 'USD',
    date: doc.date,
    status: doc.status,
    paymentMethod: doc.paymentMethod || 'Bank Transfer',
    vendorOrClient: doc.vendorOrClient || '',
    reference: doc.reference || '',
    projectId: doc.projectId ? doc.projectId.toString() : '',
    projectName: doc.projectName || '',
    notes: doc.notes || '',
    createdByName: doc.createdByName || 'Team Member',
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : '',
  }
}

export function computeBudgetUsage(
  budget: {
    _id: mongoose.Types.ObjectId
    name: string
    category: string
    period: string
    year: number
    month?: number | null
    quarter?: number | null
    amountLimit: number
    currency?: string
    notes?: string
  },
  expenses: { category: string; amount: number; date: string; status: string }[],
) {
  let spent = 0
  for (const exp of expenses) {
    if (exp.status === 'cancelled') continue
    if (exp.category !== budget.category) continue
    const ym = parseDateYearMonth(exp.date)
    if (!ym || ym.year !== budget.year) continue

    if (budget.period === 'yearly') {
      spent += exp.amount || 0
    } else if (budget.period === 'quarterly' && budget.quarter) {
      const expQ = Math.ceil(ym.month / 3)
      if (expQ === budget.quarter) spent += exp.amount || 0
    } else if (budget.period === 'monthly' && budget.month) {
      if (ym.month === budget.month) spent += exp.amount || 0
    }
  }

  const limit = Number(budget.amountLimit || 0)
  const roundedSpent = Math.round(spent * 100) / 100
  const remaining = Math.round((limit - roundedSpent) * 100) / 100
  const utilizationPct = limit > 0 ? Math.round((roundedSpent / limit) * 100) : 0

  return {
    id: budget._id.toString(),
    name: budget.name,
    category: budget.category,
    period: budget.period as 'monthly' | 'quarterly' | 'yearly',
    year: budget.year,
    month: budget.month ?? null,
    quarter: budget.quarter ?? null,
    amountLimit: limit,
    currency: (budget.currency || 'USD') as 'USD' | 'EUR' | 'GBP',
    notes: budget.notes || '',
    spent: roundedSpent,
    remaining,
    utilizationPct,
    overBudget: roundedSpent > limit,
  }
}

export function buildCashflowSeries({
  invoices,
  transactions,
  targetYear,
}: {
  invoices: { total?: number; status: string; issueDate: string; paidDate?: string; number?: string }[]
  transactions: { type: string; amount: number; date: string; status: string; reference?: string }[]
  targetYear?: number
}) {
  const year = targetYear || new Date().getUTCFullYear()
  const invoiceNumbersInLedger = new Set(
    transactions
      .filter((t) => t.type === 'income' && t.status !== 'cancelled' && t.reference)
      .map((t) => String(t.reference).trim().toUpperCase()),
  )

  const monthlyMap = new Map<number, { revenue: number; expenses: number }>()
  for (let i = 1; i <= 12; i++) monthlyMap.set(i, { revenue: 0, expenses: 0 })

  const yearlyMap = new Map<number, { revenue: number; expenses: number }>()
  const addYear = (y: number, rev: number, exp: number) => {
    const row = yearlyMap.get(y) ?? { revenue: 0, expenses: 0 }
    row.revenue += rev
    row.expenses += exp
    yearlyMap.set(y, row)
  }

  let invoiceRevenue = 0
  let manualIncome = 0
  let totalExpenses = 0
  let pendingIncome = 0
  let pendingExpenses = 0

  for (const inv of invoices) {
    if (inv.status === 'draft') continue
    const ref = String(inv.number || '').trim().toUpperCase()
    if (ref && invoiceNumbersInLedger.has(ref)) continue // prevent double-counting logged invoice income

    const ym = parseDateYearMonth(inv.paidDate || inv.issueDate)
    if (!ym) continue
    const amt = Number(inv.total || 0)

    if (inv.status === 'paid') {
      addYear(ym.year, amt, 0)
      if (ym.year === year) {
        invoiceRevenue += amt
        const m = monthlyMap.get(ym.month)
        if (m) m.revenue += amt
      }
    } else if (inv.status === 'pending' || inv.status === 'overdue') {
      if (ym.year === year) pendingIncome += amt
    }
  }

  for (const tx of transactions) {
    if (tx.status === 'cancelled') continue
    const ym = parseDateYearMonth(tx.date)
    if (!ym) continue
    const amt = Number(tx.amount || 0)

    if (tx.status === 'pending') {
      if (ym.year === year) {
        if (tx.type === 'income') pendingIncome += amt
        else pendingExpenses += amt
      }
      continue
    }

    if (tx.type === 'income') {
      addYear(ym.year, amt, 0)
      if (ym.year === year) {
        manualIncome += amt
        const m = monthlyMap.get(ym.month)
        if (m) m.revenue += amt
      }
    } else if (tx.type === 'expense') {
      addYear(ym.year, 0, amt)
      if (ym.year === year) {
        totalExpenses += amt
        const m = monthlyMap.get(ym.month)
        if (m) m.expenses += amt
      }
    }
  }

  const totalRevenue = invoiceRevenue + manualIncome
  const netProfit = totalRevenue - totalExpenses
  const profitMargin = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0

  const monthlySeries = Array.from({ length: 12 }, (_, idx) => {
    const mIdx = idx + 1
    const entry = monthlyMap.get(mIdx) ?? { revenue: 0, expenses: 0 }
    return {
      month: MONTH_NAMES[idx],
      monthIndex: mIdx,
      revenue: Math.round(entry.revenue),
      expenses: Math.round(entry.expenses),
      net: Math.round(entry.revenue - entry.expenses),
    }
  })

  if (!yearlyMap.has(year)) {
    yearlyMap.set(year, { revenue: 0, expenses: 0 })
  }

  const yearlySeries = Array.from(yearlyMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([y, v]) => ({
      year: y,
      revenue: Math.round(v.revenue),
      expenses: Math.round(v.expenses),
      net: Math.round(v.revenue - v.expenses),
    }))

  return {
    year,
    availableYears: yearlySeries.map((y) => y.year),
    summary: {
      totalRevenue: Math.round(totalRevenue),
      invoiceRevenue: Math.round(invoiceRevenue),
      manualIncome: Math.round(manualIncome),
      totalExpenses: Math.round(totalExpenses),
      netProfit: Math.round(netProfit),
      profitMargin,
      pendingIncome: Math.round(pendingIncome),
      pendingExpenses: Math.round(pendingExpenses),
    },
    monthlySeries,
    yearlySeries,
  }
}
