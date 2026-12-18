import { z } from 'zod'
import { ClientModel } from '@/lib/models/client'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import {
  ISO_DATE_RE,
  generateNextClientCode,
  resolveWorkspaceMember,
  serializeClient,
  syncClientFollowUpNotification,
} from '@/lib/server/crm'
import { assertPlanLimit } from '@/lib/server/plan-limits'

const createClientSchema = z.object({
  name: z.string().trim().min(2, 'Client name is required.').max(120),
  company: z.string().trim().min(1, 'Company name is required.').max(140),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  phone: z.string().trim().max(40).optional().default(''),
  address: z.string().trim().max(240).optional().default(''),
  type: z.enum(['Enterprise', 'SMB', 'Startup', 'Agency', 'Individual']).default('SMB'),
  status: z.enum(['New', 'Contacted', 'Interested', 'Converted', 'Active', 'Lost']).default('New'),
  managerId: z.string().optional(),
  industry: z.string().trim().max(80).optional().default(''),
  website: z.string().trim().max(120).optional().default(''),
  employees: z.string().trim().max(30).optional().default(''),
  annualValue: z.number().min(0).optional().default(0),
  followUpDue: z
    .string()
    .regex(ISO_DATE_RE, 'Follow-up date must be YYYY-MM-DD.')
    .optional()
    .or(z.literal('')),
  notes: z.string().trim().max(2000).optional().default(''),
})

function escapeCsvCell(value: unknown) {
  const str = String(value ?? '')
  return `"${str.replace(/"/g, '""')}"`
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim()
    const status = searchParams.get('status')
    const type = searchParams.get('type')
    const sort = searchParams.get('sort') || 'newest'
    const format = searchParams.get('format')
    const page = Math.max(1, Number(searchParams.get('page') || '1') || 1)
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || '10') || 10))

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (status && status !== 'all') filter.status = status
    if (type && type !== 'all') filter.type = type
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: rx }, { company: rx }, { email: rx }, { code: rx }, { industry: rx }]
    }

    const sortSpec: Record<string, 1 | -1> =
      sort === 'name'
        ? { name: 1 }
        : sort === 'oldest'
          ? { createdAt: 1 }
          : sort === 'annualValue'
            ? { annualValue: -1, createdAt: -1 }
            : sort === 'lastContact'
              ? { lastContact: -1, createdAt: -1 }
              : sort === 'followUpDue'
                ? { followUpDue: 1, createdAt: -1 }
                : { createdAt: -1 }

    if (format === 'csv') {
      const exportRows = await ClientModel.find(filter).sort(sortSpec).limit(2000).lean()
      const header = [
        'Code',
        'Name',
        'Company',
        'Email',
        'Phone',
        'Type',
        'Status',
        'Manager',
        'Industry',
        'Annual Value (USD)',
        'Last Contact',
        'Follow-up Due',
      ]
      const lines = [
        header.map(escapeCsvCell).join(','),
        ...exportRows.map((c) =>
          [
            c.code,
            c.name,
            c.company,
            c.email,
            c.phone,
            c.type,
            c.status,
            c.managerName || 'Unassigned',
            c.industry,
            c.annualValue || 0,
            c.lastContact,
            c.followUpDue || '',
          ]
            .map(escapeCsvCell)
            .join(','),
        ),
      ]
      const todayIso = new Date().toISOString().slice(0, 10)
      return new Response(lines.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="bizos-clients-${todayIso}.csv"`,
        },
      })
    }

    const todayIso = new Date().toISOString().slice(0, 10)
    const monthPrefix = todayIso.slice(0, 7)

    const [clients, total, allForStats] = await Promise.all([
      ClientModel.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ClientModel.countDocuments(filter),
      ClientModel.find({ workspaceId: ctx.workspace._id })
        .select('status followUpDue annualValue createdAt')
        .lean(),
    ])

    const statusCounts: Record<string, number> = {}
    let activeClients = 0
    let newLeads = 0
    let followUpsDue = 0
    let addedThisMonth = 0
    let totalAnnualValue = 0

    for (const c of allForStats) {
      statusCounts[c.status] = (statusCounts[c.status] ?? 0) + 1
      if (c.status === 'Active') activeClients += 1
      if (c.status === 'New') newLeads += 1
      if (c.followUpDue && c.followUpDue <= todayIso) followUpsDue += 1
      if (c.createdAt && new Date(c.createdAt).toISOString().startsWith(monthPrefix)) addedThisMonth += 1
      totalAnnualValue += Number(c.annualValue || 0)
    }

    return ok({
      todayIso,
      clients: clients.map((c) => serializeClient(c as unknown as Record<string, unknown> & { _id: { toString(): string } })),
      total,
      allCount: allForStats.length,
      statusCounts,
      summary: {
        totalClients: allForStats.length,
        activeClients,
        newLeads,
        followUpsDue,
        addedThisMonth,
        totalAnnualValue,
      },
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    await assertPlanLimit(ctx.workspace._id, 'clients')

    const parsed = createClientSchema.parse(await request.json())

    const duplicate = await ClientModel.findOne({ workspaceId: ctx.workspace._id, email: parsed.email }).lean()
    if (duplicate) {
      throw new ApiError('A client with this email already exists in your workspace.', 409)
    }

    const manager = await resolveWorkspaceMember(ctx.workspace._id, parsed.managerId, ctx.membership)
    const code = await generateNextClientCode(ctx.workspace._id)
    const todayIso = new Date().toISOString().slice(0, 10)
    const followUpDue = parsed.followUpDue || undefined

    const createdDoc = await ClientModel.create({
      workspaceId: ctx.workspace._id,
      code,
      name: parsed.name,
      company: parsed.company,
      email: parsed.email,
      phone: parsed.phone,
      address: parsed.address,
      type: parsed.type,
      status: parsed.status,
      managerId: manager._id,
      managerName: manager.name,
      managerInitials: manager.initials,
      industry: parsed.industry,
      website: parsed.website,
      employees: parsed.employees,
      annualValue: parsed.annualValue,
      lastContact: todayIso,
      followUpDue,
      notes: parsed.notes,
      followUps: followUpDue
        ? [{ date: followUpDue, channel: 'Call', outcome: 'Scheduled follow-up', done: false }]
        : [],
      internalNotes: parsed.notes
        ? [{ author: ctx.user.name, date: todayIso, body: parsed.notes }]
        : [],
    })

    if (followUpDue) {
      await syncClientFollowUpNotification({
        workspaceId: ctx.workspace._id,
        clientId: createdDoc._id.toString(),
        company: createdDoc.company,
        clientName: createdDoc.name,
        ownerId: manager._id,
        ownerName: manager.name,
        ownerInitials: manager.initials,
        followUpDue,
      })
    }

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'added a new client',
      target: parsed.company,
      type: 'client',
      metadata: { clientId: createdDoc._id.toString() },
    })

    return created({
      client: serializeClient(createdDoc.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
