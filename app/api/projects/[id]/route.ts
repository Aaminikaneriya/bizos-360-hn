import mongoose from 'mongoose'
import { z } from 'zod'
import { ActivityLogModel } from '@/lib/models/activity-log'
import { ClientModel } from '@/lib/models/client'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { TaskModel } from '@/lib/models/task'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const patchProjectSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(['planning', 'active', 'on_hold', 'completed']).optional(),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).optional(),
  progress: z.number().min(0).max(100).optional(),
  spent: z.number().min(0).optional(),
  budget: z.number().min(0).optional(),
  deadline: z.string().optional(),
  teamIds: z.array(z.string()).optional(),
  toggleMilestoneId: z.string().optional(),
  addMilestone: z.object({ title: z.string().trim().min(2), date: z.string().min(1) }).optional(),
})

async function findWorkspaceProject(workspaceId: mongoose.Types.ObjectId, idOrSlug: string) {
  if (mongoose.isValidObjectId(idOrSlug)) {
    const byId = await ProjectModel.findOne({ _id: idOrSlug, workspaceId })
    if (byId) return byId
  }
  return ProjectModel.findOne({ slug: idOrSlug.toLowerCase(), workspaceId })
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params

    const project = await findWorkspaceProject(ctx.workspace._id, id)
    if (!project) throw new ApiError('Project not found.', 404)

    const [client, members, linkedTasks, activity] = await Promise.all([
      project.clientId ? ClientModel.findOne({ _id: project.clientId, workspaceId: ctx.workspace._id }).lean() : null,
      MembershipModel.find({ workspaceId: ctx.workspace._id, _id: { $in: project.teamIds } }).lean(),
      TaskModel.find({ workspaceId: ctx.workspace._id, $or: [{ projectId: project._id }, { projectName: project.name }] })
        .sort({ dueDate: 1 })
        .lean(),
      ActivityLogModel.find({ workspaceId: ctx.workspace._id, target: project.name }).sort({ createdAt: -1 }).limit(8).lean(),
    ])

    return ok({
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
      client: client
        ? {
            id: client._id.toString(),
            name: client.company,
            contact: client.name,
            email: client.email,
            phone: client.phone,
            address: client.address,
            industry: client.industry,
          }
        : null,
      team: members.map((m) => ({
        id: m._id.toString(),
        name: m.name,
        initials: m.initials,
        role: m.jobTitle,
      })),
      linkedTasks: linkedTasks.map((t) => ({
        id: t._id.toString(),
        key: t.key,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        assigneeName: t.assigneeName,
      })),
      activity: activity.map((a) => ({
        id: a._id.toString(),
        actorName: a.actorName,
        actorInitials: a.actorInitials,
        action: a.action,
        target: a.target,
        createdAt: a.createdAt,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const parsed = patchProjectSchema.parse(await request.json())

    const project = await findWorkspaceProject(ctx.workspace._id, id)
    if (!project) throw new ApiError('Project not found.', 404)

    if (parsed.name !== undefined) project.name = parsed.name
    if (parsed.description !== undefined) project.description = parsed.description
    if (parsed.status !== undefined) project.status = parsed.status
    if (parsed.priority !== undefined) project.priority = parsed.priority
    if (parsed.progress !== undefined) project.progress = parsed.progress
    if (parsed.spent !== undefined) project.spent = parsed.spent
    if (parsed.budget !== undefined) project.budget = parsed.budget
    if (parsed.deadline !== undefined) project.deadline = parsed.deadline
    if (parsed.teamIds !== undefined) {
      project.teamIds = parsed.teamIds.map((tid) => new mongoose.Types.ObjectId(tid))
    }

    if (parsed.toggleMilestoneId) {
      const m = project.milestones.find(
        (x: { _id?: { toString(): string } }) => x._id?.toString() === parsed.toggleMilestoneId,
      )
      if (m) {
        m.state = m.state === 'done' ? 'current' : 'done'
        const doneCount = project.milestones.filter((x: { state: string }) => x.state === 'done').length
        if (project.milestones.length > 0) {
          project.progress = Math.round((doneCount / project.milestones.length) * 100)
        }
      }
    }

    if (parsed.addMilestone) {
      project.milestones.push({ title: parsed.addMilestone.title, date: parsed.addMilestone.date, state: 'upcoming' })
    }

    await project.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'updated project',
      target: project.name,
      type: 'project',
    })

    return ok({
      project: {
        id: project._id.toString(),
        slug: project.slug,
        code: project.code,
        name: project.name,
        status: project.status,
        progress: project.progress,
        milestones: project.milestones.map((m: { _id?: { toString(): string }; title: string; date: string; state: string }) => ({
          id: m._id?.toString() || '',
          title: m.title,
          date: m.date,
          state: m.state,
        })),
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params

    const project = await findWorkspaceProject(ctx.workspace._id, id)
    if (!project) throw new ApiError('Project not found.', 404)

    await ProjectModel.deleteOne({ _id: project._id, workspaceId: ctx.workspace._id })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted project',
      target: project.name,
      type: 'project',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
