import { z } from 'zod'
import { ClientModel } from '@/lib/models/client'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { logActivity } from '@/lib/server/activity'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertPlanLimit } from '@/lib/server/plan-limits'

const createProjectSchema = z.object({
  name: z.string().trim().min(3, 'Project name must be at least 3 characters.').max(120),
  clientId: z.string().optional(),
  clientName: z.string().trim().optional(),
  description: z.string().trim().max(2000).optional().default(''),
  managerId: z.string().optional(),
  teamIds: z.array(z.string()).optional(),
  startDate: z.string().min(1),
  deadline: z.string().min(1),
  budget: z.number().min(0),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).default('medium'),
  status: z.enum(['planning', 'active', 'on_hold', 'completed']).default('planning'),
})

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'project'
  )
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim()
    const status = searchParams.get('status')
    const priority = searchParams.get('priority')

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (status && status !== 'all') filter.status = status
    if (priority && priority !== 'all') filter.priority = priority
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: rx }, { code: rx }, { clientName: rx }, { description: rx }]
    }

    const projects = await ProjectModel.find(filter).sort({ createdAt: -1 }).lean()

    return ok({
      projects: projects.map((p) => ({
        id: p._id.toString(),
        slug: p.slug,
        code: p.code,
        name: p.name,
        clientId: p.clientId?.toString() || '',
        clientName: p.clientName,
        description: p.description,
        managerId: p.managerId?.toString() || '',
        managerName: p.managerName,
        teamIds: (p.teamIds || []).map((t: { toString(): string }) => t.toString()),
        startDate: p.startDate,
        deadline: p.deadline,
        budget: p.budget,
        spent: p.spent,
        priority: p.priority,
        status: p.status,
        progress: p.progress,
        milestones: (p.milestones || []).map(
          (m: { _id?: { toString(): string }; title: string; date: string; state: string }) => ({
            id: m._id?.toString() || '',
            title: m.title,
            date: m.date,
            state: m.state,
          }),
        ),
        budgetLines: p.budgetLines || [],
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    await assertPlanLimit(ctx.workspace._id, 'projects')

    const parsed = createProjectSchema.parse(await request.json())

    const client = parsed.clientId
      ? await ClientModel.findOne({ _id: parsed.clientId, workspaceId: ctx.workspace._id })
      : null
    const manager = parsed.managerId
      ? await MembershipModel.findOne({ _id: parsed.managerId, workspaceId: ctx.workspace._id })
      : ctx.membership

    const baseSlug = slugify(parsed.name)
    let slug = baseSlug
    let suffix = 2
    while (await ProjectModel.exists({ workspaceId: ctx.workspace._id, slug })) {
      slug = `${baseSlug}-${suffix++}`
    }

    const count = await ProjectModel.countDocuments({ workspaceId: ctx.workspace._id })
    const code = `PRJ-${113 + count}`
    const teamIds = parsed.teamIds?.length ? parsed.teamIds : [manager?._id?.toString() || ctx.membership._id.toString()]

    const project = await ProjectModel.create({
      workspaceId: ctx.workspace._id,
      code,
      slug,
      name: parsed.name,
      clientId: client?._id,
      clientName: client?.company || parsed.clientName || 'Internal',
      description: parsed.description || 'No description yet.',
      managerId: manager?._id ?? ctx.membership._id,
      managerName: manager?.name ?? ctx.user.name,
      teamIds,
      startDate: parsed.startDate,
      deadline: parsed.deadline,
      budget: parsed.budget,
      spent: 0,
      priority: parsed.priority,
      status: parsed.status,
      progress: parsed.status === 'completed' ? 100 : 0,
      milestones: [
        { title: 'Project kickoff', date: parsed.startDate, state: 'current' },
        { title: 'Final delivery', date: parsed.deadline, state: parsed.status === 'completed' ? 'done' : 'upcoming' },
      ],
      budgetLines: [],
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created project',
      target: parsed.name,
      type: 'project',
    })

    return created({
      project: {
        id: project._id.toString(),
        slug: project.slug,
        code: project.code,
        name: project.name,
        clientId: project.clientId?.toString() || '',
        clientName: project.clientName,
        description: project.description,
        managerId: project.managerId?.toString() || '',
        managerName: project.managerName,
        teamIds: project.teamIds.map((t: { toString(): string }) => t.toString()),
        startDate: project.startDate,
        deadline: project.deadline,
        budget: project.budget,
        spent: project.spent,
        priority: project.priority,
        status: project.status,
        progress: project.progress,
        milestones: project.milestones.map((m: { _id?: { toString(): string }; title: string; date: string; state: string }) => ({
          id: m._id?.toString() || '',
          title: m.title,
          date: m.date,
          state: m.state,
        })),
        budgetLines: project.budgetLines,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
