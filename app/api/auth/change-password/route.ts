import { z } from 'zod'
import { UserModel } from '@/lib/models/user'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { hashPassword, requireAuth, verifyPassword } from '@/lib/server/auth'

const changeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
})

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const body = await request.json()
    const parsed = changeSchema.parse(body)

    const user = await UserModel.findById(ctx.user._id).select('+passwordHash')
    if (!user) throw new ApiError('User not found.', 404)

    const matches = await verifyPassword(parsed.currentPassword, user.passwordHash)
    if (!matches) throw new ApiError('Current password is incorrect.', 400)

    user.passwordHash = await hashPassword(parsed.newPassword)
    await user.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'updated password',
      target: ctx.user.email,
      type: 'security',
    })

    return ok({ updated: true })
  } catch (err) {
    return handleApiError(err)
  }
}
