import { NotificationModel } from '@/lib/models/notification'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

export async function POST() {
  try {
    const ctx = await requireAuth()
    const res = await NotificationModel.updateMany(
      {
        workspaceId: ctx.workspace._id,
        read: false,
        $or: [{ userId: ctx.user._id }, { userId: { $exists: false } }, { userId: null }],
      },
      { $set: { read: true } },
    )
    return ok({ updated: true, modifiedCount: res.modifiedCount })
  } catch (err) {
    return handleApiError(err)
  }
}
