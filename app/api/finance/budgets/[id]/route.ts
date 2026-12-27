import { z } from 'zod'
import { FinanceBudgetModel } from '@/lib/models/finance-budget'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { computeBudgetUsage } from '@/lib/server/finance'

const patchBudgetSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  period: z.enum(['monthly', 'quarterly', 'yearly']).optional(),
  year: z.number().int().min(2020).max(2100).optional(),
  month: z.number().int().min(1).max(12).nullable().optional(),
  quarter: z.number().int().min(1).max(4).nullable().optional(),
  amountLimit: z.number().positive().max(100_000_000).optional(),
  currency: z.enum(['USD', 'EUR', 'GBP']).optional(),
  notes: z.string().trim().max(600).optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'budget')
    const parsed = patchBudgetSchema.parse(await request.json())

    const budget = await FinanceBudgetModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })
    if (!budget) throw new ApiError('Budget not found.', 404)

    if (parsed.name !== undefined) budget.name = parsed.name
    if (parsed.category !== undefined) budget.category = parsed.category
    if (parsed.period !== undefined) budget.period = parsed.period
    if (parsed.year !== undefined) budget.year = parsed.year
    if (parsed.month !== undefined) budget.month = parsed.month
    if (parsed.quarter !== undefined) budget.quarter = parsed.quarter
    if (parsed.amountLimit !== undefined) budget.amountLimit = parsed.amountLimit
    if (parsed.currency !== undefined) budget.currency = parsed.currency
    if (parsed.notes !== undefined) budget.notes = parsed.notes

    if (budget.period === 'yearly') {
      budget.month = null
      budget.quarter = null
    } else if (budget.period === 'monthly') {
      budget.quarter = null
      if (!budget.month) throw new ApiError('Select a month (1–12) for a monthly budget.', 400)
    } else if (budget.period === 'quarterly') {
      budget.month = null
      if (!budget.quarter) throw new ApiError('Select a quarter (1–4) for a quarterly budget.', 400)
    }

    await budget.save()

    const expenses = await FinanceTransactionModel.find({
      workspaceId: ctx.workspace._id,
      type: 'expense',
      category: budget.category,
    }).lean()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'updated budget',
      target: `${budget.name} (${budget.currency} ${budget.amountLimit})`,
      type: 'payment',
    })

    return ok({ budget: computeBudgetUsage(budget.toObject(), expenses) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'budget')

    const deleted = await FinanceBudgetModel.findOneAndDelete({
      _id: objId,
      workspaceId: ctx.workspace._id,
    })
    if (!deleted) throw new ApiError('Budget not found.', 404)

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted budget',
      target: deleted.name,
      type: 'payment',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
