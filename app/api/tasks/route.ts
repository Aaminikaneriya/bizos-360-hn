import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { TaskModel } from '@/lib/models/task'
import { logActivity } from '@/lib/server/activity'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required.').max(160),
  description: z.string().trim().max(2000).optional().default(''),
  status: z.enum(['todo', 'in_progress', 'review', 'done']).default('todo'),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).default('medium'),
  assigneeId: z.string().optional(),
  projectId: z.string().optional(),
  projectName: z.string().trim().optional().default('Internal'),
  dueDate: z.string().min(1),
  tags: z.array(z.string()).optional().default([]),
})

function serializeTask(t: Record<string, unknown> & { _id: { toString(): string } }) {
  return {
    id: t._id.toString(),
    key: t.key,
    title: t.title,
    description: t.description || '',
    status: t.status,
    priority: t.priority,
    assigneeId: t.assigneeId ? String(t.assigneeId) : '',
    assigneeName: t.assigneeName || '',
    projectId: t.projectId ? String(t.projectId) : '',
    project: t.projectName || 'Internal',
    dueDate: t.dueDate,
    tags: Array.isArray(t.tags) ? t.tags : [],
    subtasks: Array.isArray(t.subtasks)
      ? t.subtasks.map((s: Record<string, unknown> & { _id?: { toString(): string } }) => ({
          id: s._id?.toString() || '',
          title: s.title,
          done: Boolean(s.done),
        }))
      : [],
    comments: Array.isArray(t.comments)
      ? t.comments.map((c: Record<string, unknown> & { _id?: { toString(): string }; createdAt?: Date }) => ({
          id: c._id?.toString() || '',
          authorId: c.authorId ? String(c.authorId) : '',
          authorName: c.authorName || 'Member',
          authorInitials: c.authorInitials || 'TM',
          body: c.body,
          time: c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Just now',
        }))
      : [],
  }
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const project = searchParams.get('project')
    const q = (searchParams.get('q') || '').trim()

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (status && status !== 'all') filter.status = status
    if (project && project !== 'all') filter.projectName = project
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ title: rx }, { key: rx }, { projectName: rx }, { description: rx }]
    }

    const tasks = await TaskModel.find(filter).sort({ dueDate: 1, createdAt: -1 }).lean()
    return ok({
      tasks: tasks.map((t) => serializeTask(t as unknown as Record<string, unknown> & { _id: { toString(): string } })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const parsed = createTaskSchema.parse(await request.json())

    const assignee = parsed.assigneeId
      ? await MembershipModel.findOne({ _id: parsed.assigneeId, workspaceId: ctx.workspace._id })
      : ctx.membership

    const project = parsed.projectId
      ? await ProjectModel.findOne({ _id: parsed.projectId, workspaceId: ctx.workspace._id })
      : parsed.projectName && parsed.projectName !== 'Internal'
        ? await ProjectModel.findOne({ name: parsed.projectName, workspaceId: ctx.workspace._id })
        : null

    const count = await TaskModel.countDocuments({ workspaceId: ctx.workspace._id })
    const key = `BZ-${140 + count}`

    const createdDoc = await TaskModel.create({
      workspaceId: ctx.workspace._id,
      key,
      title: parsed.title,
      description: parsed.description,
      status: parsed.status,
      priority: parsed.priority,
      assigneeId: assignee?._id ?? ctx.membership._id,
      assigneeName: assignee?.name ?? ctx.user.name,
      projectId: project?._id,
      projectName: project?.name || parsed.projectName || 'Internal',
      dueDate: parsed.dueDate,
      tags: parsed.tags,
      subtasks: [],
      comments: [],
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created task',
      target: `${key} · ${parsed.title}`,
      type: 'task',
    })

    return created({
      task: serializeTask(createdDoc.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
