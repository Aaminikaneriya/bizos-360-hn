import { NotificationModel } from '@/lib/models/notification'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

export async function POST() {
  try {
    const ctx = await requireAuth()
    await NotificationModel.updateMany({ workspaceId: ctx.workspace._id, read: false }, { $set: { read: true } })
    return ok({ updated: true })
  } catch (err) {
    return handleApiError(err)
  }
}
