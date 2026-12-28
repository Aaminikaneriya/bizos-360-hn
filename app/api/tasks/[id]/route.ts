import mongoose from 'mongoose'
import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { TaskModel } from '@/lib/models/task'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification } from '@/lib/server/notifications'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { makeInitials, requireAuth } from '@/lib/server/auth'

const patchTaskSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(['todo', 'in_progress', 'review', 'done']).optional(),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).optional(),
  assigneeId: z.string().optional(),
  projectName: z.string().optional(),
  dueDate: z.string().optional(),
  tags: z.array(z.string()).optional(),
  subtasks: z.array(z.object({ id: z.string().optional(), title: z.string().min(1), done: z.boolean() })).optional(),
  addComment: z.string().trim().min(1).max(1000).optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid task ID.', 400)
    const parsed = patchTaskSchema.parse(await request.json())

    const task = await TaskModel.findOne({ _id: id, workspaceId: ctx.workspace._id })
    if (!task) throw new ApiError('Task not found.', 404)

    if (parsed.title !== undefined) task.title = parsed.title
    if (parsed.description !== undefined) task.description = parsed.description
    if (parsed.status !== undefined) task.status = parsed.status
    if (parsed.priority !== undefined) task.priority = parsed.priority
    if (parsed.dueDate !== undefined) task.dueDate = parsed.dueDate
    if (parsed.tags !== undefined) task.tags = parsed.tags

    if (parsed.assigneeId) {
      if (!mongoose.isValidObjectId(parsed.assigneeId)) {
        throw new ApiError('Invalid assignee ID.', 400)
      }
      const assignee = await MembershipModel.findOne({ _id: parsed.assigneeId, workspaceId: ctx.workspace._id })
      if (!assignee) {
        throw new ApiError('Assignee does not belong to this workspace.', 400)
      }
      task.assigneeId = assignee._id
      task.assigneeName = assignee.name
    }

    if (parsed.projectName !== undefined) {
      task.projectName = parsed.projectName
      const project =
        parsed.projectName !== 'Internal'
          ? await ProjectModel.findOne({ name: parsed.projectName, workspaceId: ctx.workspace._id })
          : null
      task.projectId = project?._id
    }

    if (parsed.subtasks !== undefined) {
      task.set(
        'subtasks',
        parsed.subtasks.map((s) => ({ title: s.title, done: s.done })),
      )
    }

    if (parsed.addComment) {
      task.comments.push({
        authorId: ctx.membership._id,
        authorName: ctx.user.name,
        authorInitials: ctx.user.avatarInitials,
        body: parsed.addComment,
        createdAt: new Date(),
      })
      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: 'commented on',
        target: `${task.key} · ${task.title}`,
        type: 'comment',
      })
    } else if (parsed.status === 'done') {
      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: 'completed task',
        target: `${task.key} · ${task.title}`,
        type: 'task',
      })
    }

    await task.save()
    const obj = task.toObject()

    if (obj.assigneeId && (parsed.assigneeId || parsed.status || parsed.addComment)) {
      const targetMember = await MembershipModel.findOne({ _id: obj.assigneeId, workspaceId: ctx.workspace._id })
        .select('userId')
        .lean()
      if (targetMember?.userId) {
        const title = parsed.addComment
          ? `New Comment on ${obj.key}`
          : parsed.status === 'done'
            ? `Task Completed: ${obj.key}`
            : `Task Updated: ${obj.key}`
        const detail = parsed.addComment
          ? `${ctx.user.name} commented on "${obj.title}": ${parsed.addComment.slice(0, 140)}`
          : `${ctx.user.name} updated "${obj.title}" (Status: ${obj.status.replace('_', ' ')}).`
        void dispatchNotification({
          workspaceId: ctx.workspace._id,
          recipientUserIds: [targetMember.userId],
          title,
          detail,
          href: '/tasks',
          category: 'task',
          priority: obj.priority === 'urgent' ? 'critical' : obj.priority === 'high' ? 'high' : 'normal',
          eventType: parsed.addComment ? 'task_comment' : 'task_updated',
          sendEmail: Boolean(parsed.assigneeId || parsed.status === 'done'),
          excludeUserId: ctx.user._id,
        })
      }
    }

    return ok({
      task: {
        id: obj._id.toString(),
        key: obj.key,
        title: obj.title,
        description: obj.description,
        status: obj.status,
        priority: obj.priority,
        assigneeId: obj.assigneeId?.toString() || '',
        assigneeName: obj.assigneeName || '',
        assigneeInitials: obj.assigneeName ? makeInitials(obj.assigneeName) : 'TM',
        projectId: obj.projectId?.toString() || '',
        project: obj.projectName,
        dueDate: obj.dueDate,
        tags: obj.tags,
        subtasks: obj.subtasks.map((s: { _id?: { toString(): string }; title: string; done: boolean }) => ({
          id: s._id?.toString() || '',
          title: s.title,
          done: s.done,
        })),
        comments: obj.comments.map(
          (c: { _id?: { toString(): string }; authorId?: { toString(): string }; authorName: string; authorInitials: string; body: string; createdAt?: Date }) => ({
            id: c._id?.toString() || '',
            authorId: c.authorId?.toString() || '',
            authorName: c.authorName,
            authorInitials: c.authorInitials,
            body: c.body,
            time: c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Just now',
          }),
        ),
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid task ID.', 400)
    const deleted = await TaskModel.findOneAndDelete({ _id: id, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Task not found.', 404)

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted task',
      target: `${deleted.key} · ${deleted.title}`,
      type: 'task',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
