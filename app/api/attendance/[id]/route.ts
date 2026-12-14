import { z } from 'zod'
import { AttendanceModel } from '@/lib/models/attendance'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const patchLeaveSchema = z.object({
  status: z.enum(['approved', 'declined']),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const parsed = patchLeaveSchema.parse(await request.json())

    const leave = await AttendanceModel.findOne({ _id: id, workspaceId: ctx.workspace._id, kind: 'leave' })
    if (!leave) throw new ApiError('Leave request not found.', 404)

    leave.leaveStatus = parsed.status
    leave.reviewedById = ctx.membership._id
    await leave.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: `${parsed.status} leave request for`,
      target: leave.memberName,
      type: 'leave',
    })

    return ok({
      id: leave._id.toString(),
      status: leave.leaveStatus,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
