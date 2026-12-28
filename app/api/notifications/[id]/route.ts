import { z } from 'zod'
import { NotificationModel, type NotificationDoc } from '@/lib/models/notification'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { serializeNotification } from '@/lib/server/notifications'

const patchNotificationSchema = z.object({
  read: z.boolean(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'notification')

    const doc = (await NotificationModel.findOne({
      _id: objId,
      workspaceId: ctx.workspace._id,
    }).lean()) as unknown as NotificationDoc | null
    if (!doc) throw new ApiError('Notification not found.', 404)

    const isAdmin = ['Owner', 'Admin'].includes(ctx.membership.role)
    const isOwner = !doc.userId || doc.userId.toString() === ctx.user._id.toString()
    if (!isOwner && !isAdmin) {
      throw new ApiError('You can only access your own notifications.', 403)
    }

    return ok({ notification: serializeNotification(doc) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'notification')
    const parsed = patchNotificationSchema.parse(await request.json())

    const doc = (await NotificationModel.findOne({
      _id: objId,
      workspaceId: ctx.workspace._id,
    })) as NotificationDoc | null
    if (!doc) throw new ApiError('Notification not found.', 404)

    const isAdmin = ['Owner', 'Admin'].includes(ctx.membership.role)
    const isOwner = !doc.userId || doc.userId.toString() === ctx.user._id.toString()
    if (!isOwner && !isAdmin) {
      throw new ApiError('You can only modify your own notifications.', 403)
    }

    doc.read = parsed.read
    await doc.save()

    return ok({ notification: serializeNotification(doc.toObject() as unknown as NotificationDoc) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'notification')

    const doc = (await NotificationModel.findOne({
      _id: objId,
      workspaceId: ctx.workspace._id,
    }).select('userId')) as Pick<NotificationDoc, 'userId'> | null
    if (!doc) throw new ApiError('Notification not found.', 404)

    const isAdmin = ['Owner', 'Admin'].includes(ctx.membership.role)
    const isOwner = !doc.userId || doc.userId.toString() === ctx.user._id.toString()
    if (!isOwner && !isAdmin) {
      throw new ApiError('You can only delete your own notifications.', 403)
    }

    await NotificationModel.deleteOne({ _id: objId, workspaceId: ctx.workspace._id })
    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
