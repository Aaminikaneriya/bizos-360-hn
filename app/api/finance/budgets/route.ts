import { z } from 'zod'
import { FinanceBudgetModel } from '@/lib/models/finance-budget'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { computeBudgetUsage } from '@/lib/server/finance'

const createBudgetSchema = z.object({
  name: z.string().trim().min(2, 'Budget name is required.').max(120),
  category: z.string().trim().min(1, 'Category is required.').max(80),
  period: z.enum(['monthly', 'quarterly', 'yearly']).default('monthly'),
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12).nullable().optional(),
  quarter: z.number().int().min(1).max(4).nullable().optional(),
  amountLimit: z.number().positive('Budget limit must be greater than zero.').max(100_000_000),
  currency: z.enum(['USD', 'EUR', 'GBP']).default('USD'),
  notes: z.string().trim().max(600).optional().default(''),
})

export async function GET() {
  try {
    const ctx = await requireAuth()
    const [budgets, expenses] = await Promise.all([
      FinanceBudgetModel.find({ workspaceId: ctx.workspace._id }).sort({ year: -1, createdAt: -1 }).lean(),
      FinanceTransactionModel.find({ workspaceId: ctx.workspace._id, type: 'expense' }).lean(),
    ])

    return ok({
      budgets: budgets.map((b) => computeBudgetUsage(b, expenses)),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const parsed = createBudgetSchema.parse(await request.json())

    if (parsed.period === 'monthly' && !parsed.month) {
      throw new ApiError('Select a month (1–12) for a monthly budget.', 400)
    }
    if (parsed.period === 'quarterly' && !parsed.quarter) {
      throw new ApiError('Select a quarter (1–4) for a quarterly budget.', 400)
    }

    const doc = await FinanceBudgetModel.create({
      workspaceId: ctx.workspace._id,
      name: parsed.name,
      category: parsed.category,
      period: parsed.period,
      year: parsed.year,
      month: parsed.period === 'monthly' ? parsed.month : null,
      quarter: parsed.period === 'quarterly' ? parsed.quarter : null,
      amountLimit: parsed.amountLimit,
      currency: parsed.currency,
      notes: parsed.notes,
      createdById: ctx.user._id,
    })

    const expenses = await FinanceTransactionModel.find({
      workspaceId: ctx.workspace._id,
      type: 'expense',
      category: parsed.category,
    }).lean()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created budget',
      target: `${parsed.name} (${parsed.currency} ${parsed.amountLimit})`,
      type: 'payment',
    })

    return created({ budget: computeBudgetUsage(doc.toObject(), expenses) })
  } catch (err) {
    return handleApiError(err)
  }
}
