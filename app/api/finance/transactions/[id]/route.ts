import { z } from 'zod'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { ProjectModel } from '@/lib/models/project'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { ISO_DATE_RE, serializeTransaction } from '@/lib/server/finance'

const patchTxSchema = z.object({
  type: z.enum(['income', 'expense']).optional(),
  title: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  amount: z.number().positive().max(100_000_000).optional(),
  currency: z.enum(['USD', 'EUR', 'GBP']).optional(),
  date: z.string().regex(ISO_DATE_RE).optional(),
  status: z.enum(['completed', 'pending', 'cancelled']).optional(),
  paymentMethod: z.enum(['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other']).optional(),
  vendorOrClient: z.string().trim().max(140).optional(),
  reference: z.string().trim().max(80).optional(),
  projectId: z.string().nullable().optional(),
  notes: z.string().trim().max(1500).optional(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'transaction')

    const doc = await FinanceTransactionModel.findOne({ _id: objId, workspaceId: ctx.workspace._id }).lean()
    if (!doc) throw new ApiError('Transaction not found.', 404)

    return ok({ transaction: serializeTransaction(doc) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'transaction')
    const parsed = patchTxSchema.parse(await request.json())

    const tx = await FinanceTransactionModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })
    if (!tx) throw new ApiError('Transaction not found.', 404)

    if (parsed.type !== undefined) tx.type = parsed.type
    if (parsed.title !== undefined) tx.title = parsed.title
    if (parsed.category !== undefined) tx.category = parsed.category
    if (parsed.amount !== undefined) tx.amount = parsed.amount
    if (parsed.currency !== undefined) tx.currency = parsed.currency
    if (parsed.date !== undefined) tx.date = parsed.date
    if (parsed.status !== undefined) tx.status = parsed.status
    if (parsed.paymentMethod !== undefined) tx.paymentMethod = parsed.paymentMethod
    if (parsed.vendorOrClient !== undefined) tx.vendorOrClient = parsed.vendorOrClient
    if (parsed.reference !== undefined) tx.reference = parsed.reference
    if (parsed.notes !== undefined) tx.notes = parsed.notes

    if (parsed.projectId === null || parsed.projectId === '') {
      tx.projectId = undefined
      tx.projectName = ''
    } else if (parsed.projectId !== undefined) {
      const projObjId = assertValidObjectId(parsed.projectId, 'project')
      const project = await ProjectModel.findOne({ _id: projObjId, workspaceId: ctx.workspace._id })
        .select('name')
        .lean()
      if (!project) throw new ApiError('Referenced project does not exist in this workspace.', 404)
      tx.projectId = projObjId
      tx.projectName = project.name
    }

    await tx.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: `updated ${tx.type}`,
      target: `${tx.title} (${tx.currency} ${tx.amount})`,
      type: 'payment',
    })

    return ok({ transaction: serializeTransaction(tx.toObject()) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'transaction')

    const deleted = await FinanceTransactionModel.findOneAndDelete({
      _id: objId,
      workspaceId: ctx.workspace._id,
    })
    if (!deleted) throw new ApiError('Transaction not found.', 404)

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: `deleted ${deleted.type}`,
      target: `${deleted.title} (${deleted.currency} ${deleted.amount})`,
      type: 'payment',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
