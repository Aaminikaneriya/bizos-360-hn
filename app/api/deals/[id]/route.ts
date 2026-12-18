import { z } from 'zod'
import { DealModel } from '@/lib/models/deal'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import {
  ISO_DATE_RE,
  assertValidObjectId,
  resolveWorkspaceClient,
  resolveWorkspaceMember,
} from '@/lib/server/crm'

const patchDealSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  company: z.string().trim().min(1).max(140).optional(),
  clientId: z.string().nullable().optional(),
  stage: z.enum(['Discovery', 'Proposal', 'Negotiation', 'Won', 'Lost']).optional(),
  value: z.number().min(0).optional(),
  currency: z.enum(['USD', 'EUR', 'GBP']).optional(),
  probability: z.number().min(0).max(100).optional(),
  expectedCloseDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')),
  ownerId: z.string().optional(),
  notes: z.string().trim().max(1500).optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const dealObjId = assertValidObjectId(id, 'deal')
    const parsed = patchDealSchema.parse(await request.json())

    const deal = await DealModel.findOne({ _id: dealObjId, workspaceId: ctx.workspace._id })
    if (!deal) throw new ApiError('Deal not found.', 404)

    if (parsed.title !== undefined) deal.title = parsed.title
    if (parsed.company !== undefined) deal.company = parsed.company
    if (parsed.stage !== undefined) deal.stage = parsed.stage
    if (parsed.value !== undefined) deal.value = parsed.value
    if (parsed.currency !== undefined) deal.currency = parsed.currency
    if (parsed.probability !== undefined) deal.probability = parsed.probability
    if (parsed.expectedCloseDate !== undefined) deal.expectedCloseDate = parsed.expectedCloseDate
    if (parsed.notes !== undefined) deal.notes = parsed.notes

    if (parsed.clientId === null || parsed.clientId === '') {
      deal.clientId = undefined
    } else if (parsed.clientId !== undefined) {
      const client = await resolveWorkspaceClient(ctx.workspace._id, parsed.clientId)
      if (client) {
        deal.clientId = client._id
        deal.company = client.company
      }
    }

    if (parsed.ownerId) {
      const owner = await resolveWorkspaceMember(ctx.workspace._id, parsed.ownerId, ctx.membership)
      deal.ownerId = owner._id
      deal.ownerName = owner.name
    }

    await deal.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: parsed.stage ? `moved deal to ${parsed.stage}` : 'updated deal',
      target: `${deal.title} (${deal.company})`,
      type: 'client',
      metadata: deal.clientId ? { clientId: deal.clientId.toString() } : undefined,
    })

    return ok({
      deal: {
        id: deal._id.toString(),
        title: deal.title,
        company: deal.company,
        clientId: deal.clientId?.toString() || '',
        leadId: deal.leadId?.toString() || '',
        stage: deal.stage,
        value: deal.value,
        currency: deal.currency,
        probability: deal.probability,
        expectedCloseDate: deal.expectedCloseDate,
        ownerId: deal.ownerId?.toString() || '',
        ownerName: deal.ownerName,
        notes: deal.notes,
        createdAt: deal.createdAt ? new Date(deal.createdAt).toISOString().slice(0, 10) : '',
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
    const dealObjId = assertValidObjectId(id, 'deal')

    const deleted = await DealModel.findOneAndDelete({ _id: dealObjId, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Deal not found.', 404)

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted deal',
      target: `${deleted.title} (${deleted.company})`,
      type: 'client',
      metadata: deleted.clientId ? { clientId: deleted.clientId.toString() } : undefined,
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
