import mongoose from 'mongoose'
import { z } from 'zod'
import { UserModel } from '@/lib/models/user'
import { logAdminAction, requireAdminAuth } from '@/lib/server/admin-auth'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { getClientIp } from '@/lib/server/rate-limit'

const patchUserSchema = z.object({
  status: z.enum(['active', 'suspended', 'deactivated']),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdminAuth()
    const { id } = await context.params
    if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid user ID.', 400)

    const parsed = patchUserSchema.parse(await request.json())
    const user = await UserModel.findById(id)
    if (!user) throw new ApiError('User not found.', 404)

    user.status = parsed.status
    await user.save()

    await logAdminAction({
      actor: admin.email,
      action: `Updated user status to ${parsed.status}`,
      target: user.email,
      category: 'User',
      ipAddress: getClientIp(request),
    })

    return ok({
      user: {
        id: user._id.toString(),
        status: user.status,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
