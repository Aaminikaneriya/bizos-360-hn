import { z } from 'zod'
import { DealModel } from '@/lib/models/deal'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const patchDealSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  stage: z.enum(['Discovery', 'Proposal', 'Negotiation', 'Won', 'Lost']).optional(),
  value: z.number().min(0).optional(),
  probability: z.number().min(0).max(100).optional(),
  expectedCloseDate: z.string().optional(),
  notes: z.string().trim().max(1500).optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const parsed = patchDealSchema.parse(await request.json())

    const deal = await DealModel.findOneAndUpdate(
      { _id: id, workspaceId: ctx.workspace._id },
      { $set: parsed },
      { new: true },
    )
    if (!deal) throw new ApiError('Deal not found.', 404)

    return ok({
      deal: {
        id: deal._id.toString(),
        title: deal.title,
        company: deal.company,
        clientId: deal.clientId?.toString() || '',
        stage: deal.stage,
        value: deal.value,
        currency: deal.currency,
        probability: deal.probability,
        expectedCloseDate: deal.expectedCloseDate,
        ownerId: deal.ownerId?.toString() || '',
        ownerName: deal.ownerName,
        notes: deal.notes,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const deleted = await DealModel.findOneAndDelete({ _id: id, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Deal not found.', 404)
    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
