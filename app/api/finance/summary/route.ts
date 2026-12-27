import { FinanceBudgetModel } from '@/lib/models/finance-budget'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { InvoiceModel } from '@/lib/models/invoice'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { buildCashflowSeries, computeBudgetUsage, parseDateYearMonth } from '@/lib/server/finance'

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const workspaceId = ctx.workspace._id
    const { searchParams } = new URL(request.url)
    const yearParam = Number(searchParams.get('year'))
    const targetYear =
      Number.isFinite(yearParam) && yearParam >= 2020 && yearParam <= 2100
        ? yearParam
        : new Date().getUTCFullYear()

    const [invoices, transactions, budgets] = await Promise.all([
      InvoiceModel.find({ workspaceId }).lean(),
      FinanceTransactionModel.find({ workspaceId }).sort({ date: -1, createdAt: -1 }).lean(),
      FinanceBudgetModel.find({ workspaceId }).sort({ year: -1, createdAt: -1 }).lean(),
    ])

    const cashflow = buildCashflowSeries({
      invoices,
      transactions,
      targetYear,
    })

    const expenseTransactions = transactions.filter((t) => t.type === 'expense')
    const categoryTotals = new Map<string, { amount: number; count: number }>()
    let yearExpenseTotal = 0

    for (const tx of expenseTransactions) {
      if (tx.status !== 'completed') continue
      const ym = parseDateYearMonth(tx.date)
      if (!ym || ym.year !== targetYear) continue
      const cur = categoryTotals.get(tx.category) ?? { amount: 0, count: 0 }
      cur.amount += Number(tx.amount || 0)
      cur.count += 1
      yearExpenseTotal += Number(tx.amount || 0)
      categoryTotals.set(tx.category, cur)
    }

    const categoryBreakdown = Array.from(categoryTotals.entries())
      .map(([category, v]) => ({
        category,
        amount: Math.round(v.amount),
        count: v.count,
        share: yearExpenseTotal > 0 ? Math.round((v.amount / yearExpenseTotal) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)

    const budgetsWithUsage = budgets.map((b) => computeBudgetUsage(b, expenseTransactions))

    return ok({
      year: cashflow.year,
      availableYears: cashflow.availableYears,
      summary: {
        ...cashflow.summary,
        transactionCount: transactions.length,
      },
      monthlySeries: cashflow.monthlySeries,
      yearlySeries: cashflow.yearlySeries,
      categoryBreakdown,
      budgets: budgetsWithUsage,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
