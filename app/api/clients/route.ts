import { z } from 'zod'
import { ClientModel } from '@/lib/models/client'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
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
  followUpDue: z.string().optional(),
  notes: z.string().trim().max(2000).optional().default(''),
})

function serializeClient(doc: Record<string, unknown> & { _id: { toString(): string }; createdAt?: Date }) {
  return {
    id: doc._id.toString(),
    code: doc.code,
    name: doc.name,
    company: doc.company,
    email: doc.email,
    phone: doc.phone || '',
    address: doc.address || '',
    type: doc.type,
    status: doc.status,
    managerId: doc.managerId ? String(doc.managerId) : '',
    managerName: doc.managerName || 'Unassigned',
    managerInitials: doc.managerInitials || 'TM',
    industry: doc.industry || '—',
    website: doc.website || '—',
    employees: doc.employees || '—',
    annualValue: Number(doc.annualValue || 0),
    lastContact: doc.lastContact,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString().slice(0, 10) : String(doc.lastContact),
    followUpDue: doc.followUpDue || undefined,
    notes: doc.notes || '',
    followUps: Array.isArray(doc.followUps)
      ? doc.followUps.map((f: Record<string, unknown> & { _id?: { toString(): string } }) => ({
          id: f._id?.toString() ?? '',
          date: f.date,
          channel: f.channel,
          outcome: f.outcome,
          done: Boolean(f.done),
        }))
      : [],
    internalNotes: Array.isArray(doc.internalNotes)
      ? doc.internalNotes.map((n: Record<string, unknown> & { _id?: { toString(): string } }) => ({
          id: n._id?.toString() ?? '',
          author: n.author,
          date: n.date,
          body: n.body,
        }))
      : [],
  }
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim()
    const status = searchParams.get('status')
    const type = searchParams.get('type')
    const sort = searchParams.get('sort') || 'newest'
    const page = Math.max(1, Number(searchParams.get('page') || '1'))
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || '50')))

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (status && status !== 'all') filter.status = status
    if (type && type !== 'all') filter.type = type
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: rx }, { company: rx }, { email: rx }, { code: rx }]
    }

    const sortSpec: Record<string, 1 | -1> =
      sort === 'name' ? { name: 1 } : sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 }

    const [clients, total, allForCounts] = await Promise.all([
      ClientModel.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ClientModel.countDocuments(filter),
      ClientModel.find({ workspaceId: ctx.workspace._id }).select('status followUpDue createdAt').lean(),
    ])

    return ok({
      clients: clients.map((c) => serializeClient(c as unknown as Record<string, unknown> & { _id: { toString(): string } })),
      total,
      allCount: allForCounts.length,
      statusCounts: allForCounts.reduce<Record<string, number>>((acc, c) => {
        acc[c.status] = (acc[c.status] ?? 0) + 1
        return acc
      }, {}),
      page,
      limit,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    await assertPlanLimit(ctx.workspace._id, 'clients')

    const body = await request.json()
    const parsed = createClientSchema.parse(body)

    const manager = parsed.managerId
      ? await MembershipModel.findOne({ _id: parsed.managerId, workspaceId: ctx.workspace._id })
      : ctx.membership

    const count = await ClientModel.countDocuments({ workspaceId: ctx.workspace._id })
    const code = `C-${1043 + count}`
    const todayIso = new Date().toISOString().slice(0, 10)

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
      managerId: manager?._id ?? ctx.membership._id,
      managerName: manager?.name ?? ctx.user.name,
      managerInitials: manager?.initials ?? ctx.user.avatarInitials,
      industry: parsed.industry,
      website: parsed.website,
      employees: parsed.employees,
      annualValue: parsed.annualValue,
      lastContact: todayIso,
      followUpDue: parsed.followUpDue || undefined,
      notes: parsed.notes,
      followUps: parsed.followUpDue
        ? [{ date: parsed.followUpDue, channel: 'Call', outcome: 'Scheduled follow-up', done: false }]
        : [],
      internalNotes: parsed.notes
        ? [{ author: ctx.user.name, date: todayIso, body: parsed.notes }]
        : [],
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'added a new client',
      target: parsed.company,
      type: 'client',
    })

    return created({
      client: serializeClient(createdDoc.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
