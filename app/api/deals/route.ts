import { z } from 'zod'
import { DealModel } from '@/lib/models/deal'
import { LeadModel } from '@/lib/models/lead'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import {
  ISO_DATE_RE,
  assertValidObjectId,
  resolveWorkspaceClient,
  resolveWorkspaceMember,
} from '@/lib/server/crm'

const dealSchema = z.object({
  title: z.string().trim().min(2, 'Deal title is required.').max(160),
  company: z.string().trim().min(1, 'Company name is required.').max(140),
  clientId: z.string().optional(),
  leadId: z.string().optional(),
  stage: z.enum(['Discovery', 'Proposal', 'Negotiation', 'Won', 'Lost']).default('Discovery'),
  value: z.number().min(0),
  currency: z.enum(['USD', 'EUR', 'GBP']).default('USD'),
  probability: z.number().min(0).max(100).default(50),
  expectedCloseDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')).default(''),
  ownerId: z.string().optional(),
  notes: z.string().trim().max(1500).optional().default(''),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const stage = searchParams.get('stage')
    const q = (searchParams.get('q') || '').trim()

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (stage && stage !== 'all') filter.stage = stage
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ title: rx }, { company: rx }, { ownerName: rx }]
    }

    const deals = await DealModel.find(filter).sort({ createdAt: -1 }).lean()
    return ok({
      deals: deals.map((d) => ({
        id: d._id.toString(),
        title: d.title,
        company: d.company,
        clientId: d.clientId?.toString() || '',
        leadId: d.leadId?.toString() || '',
        stage: d.stage,
        value: Number(d.value || 0),
        currency: d.currency || 'USD',
        probability: Number(d.probability ?? 50),
        expectedCloseDate: d.expectedCloseDate || '',
        ownerId: d.ownerId?.toString() || '',
        ownerName: d.ownerName || 'Unassigned',
        notes: d.notes || '',
        createdAt: d.createdAt ? new Date(d.createdAt).toISOString().slice(0, 10) : '',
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

    const [owner, client] = await Promise.all([
      resolveWorkspaceMember(ctx.workspace._id, parsed.ownerId, ctx.membership),
      resolveWorkspaceClient(ctx.workspace._id, parsed.clientId || undefined),
    ])

    let verifiedLeadId = undefined
    if (parsed.leadId) {
      const leadObjId = assertValidObjectId(parsed.leadId, 'lead')
      const lead = await LeadModel.findOne({ _id: leadObjId, workspaceId: ctx.workspace._id }).lean()
      if (!lead) throw new ApiError('Referenced lead does not exist in this workspace.', 404)
      verifiedLeadId = lead._id
    }

    const deal = await DealModel.create({
      workspaceId: ctx.workspace._id,
      title: parsed.title,
      company: client ? client.company : parsed.company,
      clientId: client?._id,
      leadId: verifiedLeadId,
      stage: parsed.stage,
      value: parsed.value,
      currency: parsed.currency,
      probability: parsed.probability,
      expectedCloseDate: parsed.expectedCloseDate,
      ownerId: owner._id,
      ownerName: owner.name,
      notes: parsed.notes,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created deal',
      target: `${deal.title} (${deal.company})`,
      type: 'client',
      metadata: client ? { clientId: client._id.toString() } : undefined,
    })

    return created({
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
