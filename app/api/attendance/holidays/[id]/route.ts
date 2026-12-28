import { HolidayModel } from '@/lib/models/holiday'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { getAttendancePermissions } from '@/lib/server/attendance'

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    if (!perms.canManageHolidays) {
      throw new ApiError('Only CEO/Owner or HR/Admin can delete company holidays.', 403)
    }

    const { id } = await context.params
    const objId = assertValidObjectId(id, 'holiday')
    const holiday = await HolidayModel.findOneAndDelete({
      _id: objId,
      workspaceId: ctx.workspace._id,
    })
    if (!holiday) throw new ApiError('Holiday not found.', 404)

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'removed company holiday',
      target: `${holiday.name} (${holiday.date})`,
      type: 'leave',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
