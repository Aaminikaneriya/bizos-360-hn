import { z } from 'zod'
import { LeadModel } from '@/lib/models/lead'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const leadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().min(1).max(140),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().max(40).optional().default(''),
  source: z.string().trim().max(80).optional().default('Inbound Website'),
  status: z.enum(['New', 'Contacted', 'Qualified', 'Converted', 'Lost']).default('New'),
  estimatedValue: z.number().min(0).optional().default(0),
  ownerId: z.string().optional(),
  followUpDue: z.string().optional().default(''),
  notes: z.string().trim().max(1500).optional().default(''),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const q = (searchParams.get('q') || '').trim()

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (status && status !== 'all') filter.status = status
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: rx }, { company: rx }, { email: rx }]
    }

    const leads = await LeadModel.find(filter).sort({ createdAt: -1 }).lean()
    return ok({
      leads: leads.map((l) => ({
        id: l._id.toString(),
        name: l.name,
        company: l.company,
        email: l.email,
        phone: l.phone,
        source: l.source,
        status: l.status,
        estimatedValue: l.estimatedValue,
        ownerId: l.ownerId?.toString() || '',
        ownerName: l.ownerName,
        followUpDue: l.followUpDue,
        notes: l.notes,
        convertedClientId: l.convertedClientId?.toString() || '',
        createdAt: l.createdAt,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const body = await request.json()
    const parsed = leadSchema.parse(body)

    const owner = parsed.ownerId
      ? await MembershipModel.findOne({ _id: parsed.ownerId, workspaceId: ctx.workspace._id })
      : ctx.membership

    const lead = await LeadModel.create({
      workspaceId: ctx.workspace._id,
      ...parsed,
      ownerId: owner?._id ?? ctx.membership._id,
      ownerName: owner?.name ?? ctx.user.name,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created lead',
      target: `${parsed.company} (${parsed.name})`,
      type: 'client',
    })

    return created({
      lead: {
        id: lead._id.toString(),
        name: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
        status: lead.status,
        estimatedValue: lead.estimatedValue,
        ownerId: lead.ownerId?.toString() || '',
        ownerName: lead.ownerName,
        followUpDue: lead.followUpDue,
        notes: lead.notes,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
