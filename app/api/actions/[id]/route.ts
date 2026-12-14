import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { NotificationModel } from '@/lib/models/notification'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const updateSchema = z.object({
  state: z.enum(['open', 'snoozed', 'resolved']).optional(),
  priority: z.enum(['critical', 'high', 'normal']).optional(),
  read: z.boolean().optional(),
  ownerId: z.string().optional(),
  dueDate: z.string().optional(),
  dueLabel: z.string().optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const body = await request.json()
    const parsed = updateSchema.parse(body)

    const existing = await NotificationModel.findOne({ _id: id, workspaceId: ctx.workspace._id })
    if (!existing) throw new ApiError('Action item not found.', 404)

    if (parsed.state) existing.actionState = parsed.state
    if (parsed.priority) existing.priority = parsed.priority
    if (typeof parsed.read === 'boolean') existing.read = parsed.read
    if (parsed.dueDate !== undefined) existing.dueDate = parsed.dueDate
    if (parsed.dueLabel !== undefined) existing.dueLabel = parsed.dueLabel
    if (parsed.ownerId) {
      const owner = await MembershipModel.findOne({ _id: parsed.ownerId, workspaceId: ctx.workspace._id })
      if (owner) {
        existing.ownerId = owner._id
        existing.ownerName = owner.name
        existing.ownerInitials = owner.initials
      }
    }

    await existing.save()

    if (parsed.state === 'resolved') {
      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: 'resolved action',
        target: existing.title,
        type: 'task',
      })
    }

    return ok({
      item: {
        id: existing._id.toString(),
        title: existing.title,
        detail: existing.detail,
        category: existing.category,
        priority: existing.priority,
        state: existing.actionState,
        cta: existing.cta,
        targetHref: existing.href,
        dueLabel: existing.dueLabel,
        dueDate: existing.dueDate,
        ownerId: existing.ownerId?.toString() || '',
        ownerName: existing.ownerName,
        ownerInitials: existing.ownerInitials,
        impact: existing.impact,
        read: existing.read,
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
    const deleted = await NotificationModel.findOneAndDelete({ _id: id, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Action item not found.', 404)
    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
