import { z } from 'zod'
import { ProjectModel } from '@/lib/models/project'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification } from '@/lib/server/notifications'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId, resolveWorkspaceMember } from '@/lib/server/crm'
import { assertPlanLimit } from '@/lib/server/plan-limits'
import {
  ISO_DATE_RE,
  buildWorkspaceMemberMap,
  generateNextProjectCode,
  resolveOptionalWorkspaceClient,
  resolveWorkspaceMembersList,
  serializeProject,
} from '@/lib/server/projects'

const createProjectSchema = z
  .object({
    name: z.string().trim().min(3, 'Project name must be at least 3 characters.').max(120),
    clientId: z.string().optional(),
    clientName: z.string().trim().max(140).optional(),
    description: z.string().trim().max(2000).optional().default(''),
    managerId: z.string().optional(),
    teamIds: z.array(z.string()).optional(),
    startDate: z.string().regex(ISO_DATE_RE, 'Start date must be YYYY-MM-DD.'),
    deadline: z.string().regex(ISO_DATE_RE, 'Deadline must be YYYY-MM-DD.'),
    budget: z.number().min(0, 'Budget must be zero or greater.').max(10_000_000),
    priority: z.enum(['urgent', 'high', 'medium', 'low']).default('medium'),
    status: z.enum(['planning', 'active', 'on_hold', 'completed']).default('planning'),
  })
  .refine((d) => d.deadline >= d.startDate, {
    message: 'Deadline must be on or after the start date.',
    path: ['deadline'],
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
    const client = searchParams.get('client')
    const manager = searchParams.get('manager')
    const sort = searchParams.get('sort') || 'newest'

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (status && status !== 'all') filter.status = status
    if (priority && priority !== 'all') filter.priority = priority
    if (client && client !== 'all') {
      filter.clientId = assertValidObjectId(client, 'client')
    }
    if (manager && manager !== 'all') {
      filter.managerId = assertValidObjectId(manager, 'manager')
    }
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: rx }, { code: rx }, { clientName: rx }, { managerName: rx }, { description: rx }]
    }

    const sortSpec: Record<string, 1 | -1> =
      sort === 'deadline'
        ? { deadline: 1 }
        : sort === 'progress'
          ? { progress: -1 }
          : sort === 'budget'
            ? { budget: -1 }
            : sort === 'name'
              ? { name: 1 }
              : { createdAt: -1 }

    const [projects, memberMap] = await Promise.all([
      ProjectModel.find(filter).sort(sortSpec).lean(),
      buildWorkspaceMemberMap(ctx.workspace._id),
    ])

    return ok({
      projects: projects.map((p) =>
        serializeProject(p as unknown as Record<string, unknown> & { _id: { toString(): string } }, memberMap),
      ),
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

    const [client, manager, verifiedMembers] = await Promise.all([
      resolveOptionalWorkspaceClient(ctx.workspace._id, parsed.clientId || undefined),
      resolveWorkspaceMember(ctx.workspace._id, parsed.managerId || undefined, ctx.membership),
      resolveWorkspaceMembersList(ctx.workspace._id, parsed.teamIds ?? []),
    ])

    const teamObjectIds = Array.from(
      new Set([manager._id.toString(), ...verifiedMembers.map((m) => m._id.toString())]),
    )

    const baseSlug = slugify(parsed.name)
    let slug = baseSlug
    let suffix = 2
    while (await ProjectModel.exists({ workspaceId: ctx.workspace._id, slug })) {
      slug = `${baseSlug}-${suffix++}`
    }

    const code = await generateNextProjectCode(ctx.workspace._id)

    const project = await ProjectModel.create({
      workspaceId: ctx.workspace._id,
      code,
      slug,
      name: parsed.name,
      clientId: client?._id,
      clientName: client?.company || parsed.clientName || 'Internal',
      description: parsed.description || 'No description yet.',
      managerId: manager._id,
      managerName: manager.name,
      teamIds: teamObjectIds,
      startDate: parsed.startDate,
      deadline: parsed.deadline,
      budget: parsed.budget,
      spent: 0,
      priority: parsed.priority,
      status: parsed.status,
      progress: parsed.status === 'completed' ? 100 : 0,
      milestones: [
        { title: 'Project kickoff', date: parsed.startDate, state: parsed.status === 'completed' ? 'done' : 'current' },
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
      metadata: { projectId: project._id.toString() },
    })

    void dispatchNotification({
      workspaceId: ctx.workspace._id,
      recipientUserIds: [manager.userId, ...verifiedMembers.map((m) => m.userId)],
      title: `New Project: ${parsed.name}`,
      detail: `${ctx.user.name} created project "${parsed.name}" for ${client?.company || parsed.clientName || 'Internal'}.`,
      href: `/projects/${project._id.toString()}`,
      category: 'project',
      priority: parsed.priority === 'high' ? 'high' : 'normal',
      eventType: 'project_created',
      sendEmail: true,
      dedupeKey: `project-created-${project._id.toString()}`,
      excludeUserId: ctx.user._id,
    })

    const memberMap = await buildWorkspaceMemberMap(ctx.workspace._id)

    return created({
      project: serializeProject(
        project.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } },
        memberMap,
      ),
    })
  } catch (err) {
    if (err instanceof ApiError) return handleApiError(err)
    return handleApiError(err)
  }
}
