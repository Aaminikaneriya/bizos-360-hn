import { z } from 'zod'
import { LeadModel } from '@/lib/models/lead'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification, getWorkspaceUserIdsByRoles } from '@/lib/server/notifications'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { ISO_DATE_RE, resolveWorkspaceMember } from '@/lib/server/crm'

const leadSchema = z.object({
  name: z.string().trim().min(2, 'Lead name is required.').max(120),
  company: z.string().trim().min(1, 'Company name is required.').max(140),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  phone: z.string().trim().max(40).optional().default(''),
  source: z.string().trim().max(80).optional().default('Inbound Website'),
  status: z.enum(['New', 'Contacted', 'Qualified', 'Converted', 'Lost']).default('New'),
  estimatedValue: z.number().min(0).optional().default(0),
  ownerId: z.string().optional(),
  followUpDue: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')).default(''),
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
      filter.$or = [{ name: rx }, { company: rx }, { email: rx }, { source: rx }]
    }

    const leads = await LeadModel.find(filter).sort({ createdAt: -1 }).lean()
    return ok({
      leads: leads.map((l) => ({
        id: l._id.toString(),
        name: l.name,
        company: l.company,
        email: l.email,
        phone: l.phone || '',
        source: l.source || 'Inbound Website',
        status: l.status,
        estimatedValue: Number(l.estimatedValue || 0),
        ownerId: l.ownerId?.toString() || '',
        ownerName: l.ownerName || 'Unassigned',
        followUpDue: l.followUpDue || '',
        notes: l.notes || '',
        convertedClientId: l.convertedClientId?.toString() || '',
        createdAt: l.createdAt ? new Date(l.createdAt).toISOString().slice(0, 10) : '',
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const parsed = leadSchema.parse(await request.json())

    const owner = await resolveWorkspaceMember(ctx.workspace._id, parsed.ownerId, ctx.membership)

    const lead = await LeadModel.create({
      workspaceId: ctx.workspace._id,
      ...parsed,
      ownerId: owner._id,
      ownerName: owner.name,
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

    const crmRecipients = await getWorkspaceUserIdsByRoles(ctx.workspace._id, ['Owner', 'Admin', 'Manager'])
    void dispatchNotification({
      workspaceId: ctx.workspace._id,
      recipientUserIds: [owner.userId, ...crmRecipients],
      title: `New Lead: ${parsed.company}`,
      detail: `${ctx.user.name} added lead ${parsed.name} from ${parsed.company}.`,
      href: '/clients',
      category: 'crm',
      priority: 'normal',
      eventType: 'lead_created',
      dedupeKey: `lead-created-${lead._id.toString()}`,
      excludeUserId: ctx.user._id,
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
        convertedClientId: '',
        createdAt: lead.createdAt ? new Date(lead.createdAt).toISOString().slice(0, 10) : '',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
