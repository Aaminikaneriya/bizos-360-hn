import { z } from 'zod'
import { DealModel } from '@/lib/models/deal'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const dealSchema = z.object({
  title: z.string().trim().min(2).max(160),
  company: z.string().trim().min(1).max(140),
  clientId: z.string().optional(),
  stage: z.enum(['Discovery', 'Proposal', 'Negotiation', 'Won', 'Lost']).default('Discovery'),
  value: z.number().min(0),
  currency: z.string().default('USD'),
  probability: z.number().min(0).max(100).default(50),
  expectedCloseDate: z.string().optional().default(''),
  ownerId: z.string().optional(),
  notes: z.string().trim().max(1500).optional().default(''),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const stage = searchParams.get('stage')

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (stage && stage !== 'all') filter.stage = stage

    const deals = await DealModel.find(filter).sort({ createdAt: -1 }).lean()
    return ok({
      deals: deals.map((d) => ({
        id: d._id.toString(),
        title: d.title,
        company: d.company,
        clientId: d.clientId?.toString() || '',
        stage: d.stage,
        value: d.value,
        currency: d.currency,
        probability: d.probability,
        expectedCloseDate: d.expectedCloseDate,
        ownerId: d.ownerId?.toString() || '',
        ownerName: d.ownerName,
        notes: d.notes,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const parsed = dealSchema.parse(await request.json())
    const owner = parsed.ownerId
      ? await MembershipModel.findOne({ _id: parsed.ownerId, workspaceId: ctx.workspace._id })
      : ctx.membership

    const deal = await DealModel.create({
      workspaceId: ctx.workspace._id,
      ...parsed,
      clientId: parsed.clientId || undefined,
      ownerId: owner?._id ?? ctx.membership._id,
      ownerName: owner?.name ?? ctx.user.name,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created deal',
      target: `${parsed.title} (${parsed.company})`,
      type: 'client',
    })

    return created({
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
