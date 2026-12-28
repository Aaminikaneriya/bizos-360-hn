import mongoose from 'mongoose'
import { z } from 'zod'
import { ActivityLogModel } from '@/lib/models/activity-log'
import { ClientModel } from '@/lib/models/client'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { TaskModel } from '@/lib/models/task'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification } from '@/lib/server/notifications'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { resolveWorkspaceMember } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  buildWorkspaceMemberMap,
  resolveOptionalWorkspaceClient,
  resolveWorkspaceMembersList,
  serializeProject,
} from '@/lib/server/projects'

const patchProjectSchema = z.object({
  name: z.string().trim().min(3, 'Project name must be at least 3 characters.').max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  clientId: z.string().nullable().optional(),
  clientName: z.string().trim().max(140).optional(),
  managerId: z.string().optional(),
  status: z.enum(['planning', 'active', 'on_hold', 'completed']).optional(),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).optional(),
  progress: z.number().min(0).max(100).optional(),
  spent: z.number().min(0).optional(),
  budget: z.number().min(0).max(10_000_000).optional(),
  startDate: z.string().regex(ISO_DATE_RE, 'Start date must be YYYY-MM-DD.').optional(),
  deadline: z.string().regex(ISO_DATE_RE, 'Deadline must be YYYY-MM-DD.').optional(),
  teamIds: z.array(z.string()).optional(),
  toggleMilestoneId: z.string().optional(),
  addMilestone: z
    .object({
      title: z.string().trim().min(2, 'Milestone title is required.').max(120),
      date: z.string().regex(ISO_DATE_RE, 'Milestone date must be YYYY-MM-DD.'),
    })
    .optional(),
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

    const [client, memberMap, linkedTasks, activity] = await Promise.all([
      project.clientId ? ClientModel.findOne({ _id: project.clientId, workspaceId: ctx.workspace._id }).lean() : null,
      buildWorkspaceMemberMap(ctx.workspace._id),
      TaskModel.find({
        workspaceId: ctx.workspace._id,
        $or: [{ projectId: project._id }, { projectName: project.name }],
      })
        .sort({ dueDate: 1 })
        .lean(),
      ActivityLogModel.find({
        workspaceId: ctx.workspace._id,
        type: 'project',
        $or: [{ 'metadata.projectId': project._id.toString() }, { target: project.name }],
      })
        .sort({ createdAt: -1 })
        .limit(12)
        .lean(),
    ])

    const serialized = serializeProject(
      project.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } },
      memberMap,
    )

    const team = serialized.teamIds.map((tid) => {
      const m = memberMap.get(tid)
      return m ?? { id: tid, name: 'Team member', initials: 'TM', role: 'Member' }
    })

    return ok({
      project: serialized,
      client: client
        ? {
            id: client._id.toString(),
            name: client.company,
            contact: client.name,
            email: client.email,
            phone: client.phone,
            address: client.address,
            industry: client.industry,
            since: client.createdAt ? new Date(client.createdAt).toISOString().slice(0, 10) : client.lastContact,
          }
        : null,
      team,
      linkedTasks: linkedTasks.map((t) => {
        const assignee = t.assigneeId ? memberMap.get(t.assigneeId.toString()) : undefined
        return {
          id: t._id.toString(),
          key: t.key,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
          assigneeId: t.assigneeId?.toString() || '',
          assigneeName: assignee?.name || t.assigneeName || 'Unassigned',
          assigneeInitials: assignee?.initials || 'TM',
        }
      }),
      activity: activity.map((a) => ({
        id: a._id.toString(),
        actorName: a.actorName,
        actorInitials: a.actorInitials,
        action: a.action,
        target: a.target,
        createdAt: a.createdAt ? new Date(a.createdAt).toISOString() : '',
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

    const nextStart = parsed.startDate ?? project.startDate
    const nextDeadline = parsed.deadline ?? project.deadline
    if (nextDeadline < nextStart) {
      throw new ApiError('Deadline must be on or after the start date.', 400)
    }

    if (parsed.name !== undefined) project.name = parsed.name
    if (parsed.description !== undefined) project.description = parsed.description
    if (parsed.status !== undefined) project.status = parsed.status
    if (parsed.priority !== undefined) project.priority = parsed.priority
    if (parsed.progress !== undefined) project.progress = parsed.progress
    if (parsed.spent !== undefined) project.spent = parsed.spent
    if (parsed.budget !== undefined) project.budget = parsed.budget
    if (parsed.startDate !== undefined) project.startDate = parsed.startDate
    if (parsed.deadline !== undefined) project.deadline = parsed.deadline

    if (parsed.clientId === null || parsed.clientId === '') {
      project.clientId = undefined
      if (parsed.clientName !== undefined) project.clientName = parsed.clientName || 'Internal'
    } else if (parsed.clientId !== undefined) {
      const client = await resolveOptionalWorkspaceClient(ctx.workspace._id, parsed.clientId)
      if (client) {
        project.clientId = client._id
        project.clientName = client.company
      }
    }

    if (parsed.managerId !== undefined) {
      const manager = await resolveWorkspaceMember(ctx.workspace._id, parsed.managerId, ctx.membership)
      project.managerId = manager._id
      project.managerName = manager.name
      if (!project.teamIds.some((t: { toString(): string }) => t.toString() === manager._id.toString())) {
        project.teamIds.push(manager._id)
      }
    }

    if (parsed.teamIds !== undefined) {
      const verified = await resolveWorkspaceMembersList(ctx.workspace._id, parsed.teamIds)
      const managerStr = project.managerId?.toString()
      const mergedIds = Array.from(
        new Set([...(managerStr ? [managerStr] : []), ...verified.map((m) => m._id.toString())]),
      )
      project.teamIds = mergedIds.map((tid) => new mongoose.Types.ObjectId(tid))
    }

    if (parsed.toggleMilestoneId) {
      const m = project.milestones.find(
        (x: { _id?: { toString(): string } }) => x._id?.toString() === parsed.toggleMilestoneId,
      )
      if (!m) throw new ApiError('Milestone not found.', 404)
      m.state = m.state === 'done' ? 'current' : 'done'
      const doneCount = project.milestones.filter((x: { state: string }) => x.state === 'done').length
      if (project.milestones.length > 0) {
        project.progress = Math.round((doneCount / project.milestones.length) * 100)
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
      action: parsed.addMilestone
        ? 'added milestone on'
        : parsed.toggleMilestoneId
          ? 'updated milestone on'
          : parsed.status
            ? `marked project ${parsed.status.replace('_', ' ')}`
            : 'updated project',
      target: project.name,
      type: 'project',
      metadata: { projectId: project._id.toString() },
    })

    const memberMap = await buildWorkspaceMemberMap(ctx.workspace._id)

    if (parsed.status || parsed.addMilestone || parsed.toggleMilestoneId) {
      const teamMemberIds = (project.teamIds || []).map((tid: { toString(): string }) => tid.toString())
      const teamDocs = await MembershipModel.find({
        _id: { $in: teamMemberIds },
        workspaceId: ctx.workspace._id,
        userId: { $ne: null },
      })
        .select('userId')
        .lean()
      void dispatchNotification({
        workspaceId: ctx.workspace._id,
        recipientUserIds: teamDocs.map((m) => m.userId),
        title: `Project Updated: ${project.name}`,
        detail: parsed.addMilestone
          ? `${ctx.user.name} added milestone "${parsed.addMilestone.title}".`
          : parsed.status
            ? `${ctx.user.name} marked "${project.name}" as ${parsed.status.replace('_', ' ')}.`
            : `${ctx.user.name} updated milestone progress on "${project.name}" (${project.progress}%).`,
        href: `/projects/${project._id.toString()}`,
        category: 'project',
        priority: parsed.status === 'on_hold' ? 'high' : 'normal',
        eventType: 'project_updated',
        sendEmail: Boolean(parsed.status),
        excludeUserId: ctx.user._id,
      })
    }

    return ok({
      project: serializeProject(
        project.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } },
        memberMap,
      ),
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

    await Promise.all([
      ProjectModel.deleteOne({ _id: project._id, workspaceId: ctx.workspace._id }),
      TaskModel.updateMany({ workspaceId: ctx.workspace._id, projectId: project._id }, { $unset: { projectId: 1 } }),
    ])

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted project',
      target: project.name,
      type: 'project',
      metadata: { projectId: project._id.toString() },
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
