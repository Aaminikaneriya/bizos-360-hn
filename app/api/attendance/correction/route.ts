import { z } from 'zod'
import { AttendanceModel } from '@/lib/models/attendance'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  HM_RE,
  ISO_DATE_RE,
  calculateNetWorkingMinutes,
  determineShiftStatus,
  getAttendancePermissions,
  resolveTimezone,
} from '@/lib/server/attendance'

const correctionSchema = z.object({
  membershipId: z.string().min(1, 'Employee is required.'),
  date: z.string().regex(ISO_DATE_RE, 'Date must be YYYY-MM-DD.'),
  mode: z.enum(['In Office', 'Remote', 'On Leave']).default('In Office'),
  attendanceStatus: z.enum(['Present', 'Late', 'Half-day', 'Absent', 'On Leave']).optional(),
  checkInAt: z.string().regex(HM_RE, 'Use HH:mm format.').optional().or(z.literal('')).default(''),
  checkOutAt: z.string().regex(HM_RE, 'Use HH:mm format.').optional().or(z.literal('')).default(''),
  breakMinutes: z.number().min(0).max(480).default(0),
  location: z.string().trim().max(120).optional().default(''),
  correctionNote: z.string().trim().min(4, 'Provide a reason for this manual correction.').max(500),
})

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    if (!perms.canCorrectAttendance) {
      throw new ApiError('Only CEO, HR, or Managers can manually correct attendance records.', 403)
    }

    const parsed = correctionSchema.parse(await request.json())
    const memberObjId = assertValidObjectId(parsed.membershipId, 'employee')

    const member = await MembershipModel.findOne({ _id: memberObjId, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Employee not found in this workspace.', 404)

    if (parsed.checkInAt && parsed.checkOutAt && parsed.checkOutAt < parsed.checkInAt) {
      throw new ApiError('Check-out time must be after check-in time.', 400)
    }

    const tz = resolveTimezone(member.timezone, ctx.workspace.locale?.timezone)
    const workingMinutes =
      parsed.checkInAt && parsed.checkOutAt
        ? calculateNetWorkingMinutes(parsed.checkInAt, parsed.checkOutAt, parsed.breakMinutes)
        : 0

    const resolvedStatus =
      parsed.attendanceStatus ||
      (parsed.mode === 'On Leave'
        ? 'On Leave'
        : determineShiftStatus({
            checkInAt: parsed.checkInAt,
            workingMinutes,
            hasCheckedOut: Boolean(parsed.checkOutAt),
          }))

    const existing = await AttendanceModel.findOne({
      workspaceId: ctx.workspace._id,
      membershipId: member._id,
      kind: 'shift',
      date: parsed.date,
    })

    const shift = await AttendanceModel.findOneAndUpdate(
      {
        workspaceId: ctx.workspace._id,
        membershipId: member._id,
        kind: 'shift',
        date: parsed.date,
      },
      {
        $set: {
          memberName: member.name,
          memberInitials: member.initials,
          kind: 'shift',
          timezone: tz,
          mode: parsed.mode,
          attendanceStatus: resolvedStatus,
          checkInAt: parsed.checkInAt,
          checkOutAt: parsed.checkOutAt,
          breakMinutes: parsed.breakMinutes,
          activeBreakStartAt: '',
          workingMinutes,
          location: parsed.location || member.location || 'Office',
          isManualCorrection: true,
          correctedById: ctx.membership._id,
          correctedByName: ctx.user.name,
          correctionNote: parsed.correctionNote,
          correctedAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after' },
    )

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: existing ? 'corrected attendance record for' : 'added manual attendance record for',
      target: `${member.name} (${parsed.date} · ${resolvedStatus})`,
      type: 'leave',
      metadata: {
        date: parsed.date,
        previousCheckIn: existing?.checkInAt || null,
        previousCheckOut: existing?.checkOutAt || null,
        newCheckIn: parsed.checkInAt,
        newCheckOut: parsed.checkOutAt,
        breakMinutes: parsed.breakMinutes,
        correctionNote: parsed.correctionNote,
      },
    })

    return ok({
      shift: {
        id: shift._id.toString(),
        memberId: shift.membershipId.toString(),
        memberName: shift.memberName,
        date: shift.date,
        mode: shift.mode,
        status: shift.attendanceStatus,
        checkInAt: shift.checkInAt,
        checkOutAt: shift.checkOutAt,
        breakMinutes: shift.breakMinutes,
        workingMinutes: shift.workingMinutes,
        isManualCorrection: true,
        correctedByName: shift.correctedByName,
        correctionNote: shift.correctionNote,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
