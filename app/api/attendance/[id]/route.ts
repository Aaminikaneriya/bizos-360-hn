import { z } from 'zod'
import { leaveTypes } from '@/lib/attendance-data'
import { AttendanceModel } from '@/lib/models/attendance'
import { EmployeeProfileModel } from '@/lib/models/employee-profile'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification } from '@/lib/server/notifications'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  computeAttendanceLeaveBalances,
  countInclusiveDays,
  findOverlappingLeave,
  getAttendancePermissions,
  getLocalDateAndTime,
  isTrackedBalanceLeaveType,
  resolveTimezone,
} from '@/lib/server/attendance'

const patchRecordSchema = z.object({
  // Leave review action (Manager / HR / Owner)
  status: z.enum(['approved', 'declined', 'cancelled']).optional(),
  reviewNote: z.string().trim().max(500).optional(),
  // Leave edit fields (Owner of pending request, or HR/Admin)
  leaveType: z.enum(leaveTypes).optional(),
  startDate: z.string().regex(ISO_DATE_RE).optional(),
  endDate: z.string().regex(ISO_DATE_RE).optional(),
  reason: z.string().trim().min(3).max(500).optional(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'attendance record')

    const record = await AttendanceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id }).lean()
    if (!record) throw new ApiError('Attendance or leave record not found.', 404)

    const isSelf = record.membershipId.toString() === ctx.membership._id.toString()
    if (!perms.canViewAll && !isSelf) {
      throw new ApiError('You can only view your own attendance records.', 403)
    }

    return ok({
      record: {
        id: record._id.toString(),
        kind: record.kind,
        memberId: record.membershipId.toString(),
        memberName: record.memberName,
        memberInitials: record.memberInitials,
        date: record.date,
        timezone: record.timezone,
        mode: record.mode,
        status: record.attendanceStatus,
        checkInAt: record.checkInAt,
        checkOutAt: record.checkOutAt,
        breakMinutes: Number(record.breakMinutes || 0),
        workingMinutes: Number(record.workingMinutes || 0),
        isManualCorrection: Boolean(record.isManualCorrection),
        correctionNote: record.correctionNote || '',
        correctedByName: record.correctedByName || '',
        leaveType: record.leaveType,
        startDate: record.startDate,
        endDate: record.endDate,
        days: record.days,
        reason: record.reason,
        leaveStatus: record.leaveStatus,
        reviewedByName: record.reviewedByName || '',
        reviewNote: record.reviewNote || '',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'leave request')
    const parsed = patchRecordSchema.parse(await request.json())

    const leave = await AttendanceModel.findOne({
      _id: objId,
      workspaceId: ctx.workspace._id,
      kind: 'leave',
    })
    if (!leave) throw new ApiError('Leave request not found.', 404)

    const isSelf = leave.membershipId.toString() === ctx.membership._id.toString()

    // Handle editing dates / type / reason on a pending leave request
    const isEditingFields =
      parsed.leaveType !== undefined ||
      parsed.startDate !== undefined ||
      parsed.endDate !== undefined ||
      parsed.reason !== undefined

    if (isEditingFields) {
      if (!isSelf && !perms.canApproveLeave) {
        throw new ApiError('Insufficient permissions to edit this leave request.', 403)
      }
      if (leave.leaveStatus !== 'pending' && !perms.canCorrectAttendance) {
        throw new ApiError('Only pending leave requests can be edited.', 400)
      }

      const nextType = parsed.leaveType ?? leave.leaveType
      const nextStart = parsed.startDate ?? leave.startDate
      const nextEnd = parsed.endDate ?? leave.endDate
      if (nextEnd < nextStart) {
        throw new ApiError('End date must be on or after start date.', 400)
      }

      const overlap = await findOverlappingLeave({
        workspaceId: ctx.workspace._id,
        membershipId: leave.membershipId,
        startDate: nextStart,
        endDate: nextEnd,
        excludeId: leave._id,
      })
      if (overlap) {
        throw new ApiError(
          `Updated dates overlap with existing ${overlap.leaveStatus} ${overlap.leaveType} leave (${overlap.startDate} to ${overlap.endDate}).`,
          409,
        )
      }

      const nextDays = countInclusiveDays(nextStart, nextEnd)
      if (isTrackedBalanceLeaveType(nextType)) {
        const year = Number(nextStart.slice(0, 4))
        const [profile, others] = await Promise.all([
          EmployeeProfileModel.findOne({ workspaceId: ctx.workspace._id, membershipId: leave.membershipId })
            .select('leaveAllowance')
            .lean(),
          AttendanceModel.find({
            workspaceId: ctx.workspace._id,
            membershipId: leave.membershipId,
            kind: 'leave',
            leaveType: nextType,
            _id: { $ne: leave._id },
            startDate: { $regex: `^${year}-` },
          })
            .select('leaveType leaveStatus days startDate')
            .lean(),
        ])
        const bal = computeAttendanceLeaveBalances(profile?.leaveAllowance, others, year).find(
          (b) => b.type === nextType,
        )
        if (bal && bal.remaining !== null && nextDays > bal.remaining) {
          throw new ApiError(
            `Insufficient ${nextType} leave balance. Remaining: ${bal.remaining} day(s), requested: ${nextDays} day(s).`,
            400,
          )
        }
      }

      leave.leaveType = nextType
      leave.startDate = nextStart
      leave.endDate = nextEnd
      leave.days = nextDays
      if (parsed.reason !== undefined) leave.reason = parsed.reason
    }

    // Handle status transitions
    if (parsed.status !== undefined) {
      if (parsed.status === 'cancelled') {
        if (!isSelf && !perms.canApproveLeave) {
          throw new ApiError('You can only cancel your own leave request.', 403)
        }
        if (leave.leaveStatus === 'declined') {
          throw new ApiError('Declined leave requests cannot be cancelled.', 400)
        }
        if (leave.leaveStatus === 'approved' && !perms.canApproveLeave) {
          throw new ApiError('Only a manager or HR can cancel an already approved leave.', 403)
        }
        leave.leaveStatus = 'cancelled'
      } else {
        // approve / decline -> authorized managers / HR / CEO only
        if (!perms.canApproveLeave) {
          throw new ApiError('Only CEO, HR, or Managers can approve or decline leave requests.', 403)
        }

        if (parsed.status === 'approved' && isTrackedBalanceLeaveType(leave.leaveType)) {
          const year = Number(leave.startDate.slice(0, 4))
          const [profile, others] = await Promise.all([
            EmployeeProfileModel.findOne({ workspaceId: ctx.workspace._id, membershipId: leave.membershipId })
              .select('leaveAllowance')
              .lean(),
            AttendanceModel.find({
              workspaceId: ctx.workspace._id,
              membershipId: leave.membershipId,
              kind: 'leave',
              leaveType: leave.leaveType,
              _id: { $ne: leave._id },
              startDate: { $regex: `^${year}-` },
            })
              .select('leaveType leaveStatus days startDate')
              .lean(),
          ])
          const bal = computeAttendanceLeaveBalances(profile?.leaveAllowance, others, year).find(
            (b) => b.type === leave.leaveType,
          )
          if (bal && bal.remaining !== null && leave.days > bal.remaining) {
            throw new ApiError(
              `Cannot approve: insufficient ${leave.leaveType} balance (${bal.remaining}d left, ${leave.days}d requested).`,
              400,
            )
          }
        }

        leave.leaveStatus = parsed.status
        leave.reviewedById = ctx.membership._id
        leave.reviewedByName = ctx.user.name
        leave.reviewedAt = new Date()
        if (parsed.reviewNote !== undefined) leave.reviewNote = parsed.reviewNote
      }
    }

    await leave.save()

    // Sync Membership.status when an approved leave covers today (or revert on cancel/decline)
    const targetMember = await MembershipModel.findOne({
      _id: leave.membershipId,
      workspaceId: ctx.workspace._id,
    }).select('timezone status userId')
    if (targetMember) {
      const tz = resolveTimezone(targetMember.timezone, ctx.workspace.locale?.timezone)
      const { dateIso: localToday } = getLocalDateAndTime(new Date(), tz)
      if (leave.startDate <= localToday && leave.endDate >= localToday) {
        if (leave.leaveStatus === 'approved') {
          await MembershipModel.updateOne({ _id: targetMember._id }, { $set: { status: 'On Leave' } })
        } else if (
          (leave.leaveStatus === 'cancelled' || leave.leaveStatus === 'declined') &&
          targetMember.status === 'On Leave'
        ) {
          await MembershipModel.updateOne({ _id: targetMember._id }, { $set: { status: 'Active' } })
        }
      }
    }

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: parsed.status ? `${parsed.status} leave request for` : 'updated leave request for',
      target: `${leave.memberName} (${leave.startDate} – ${leave.endDate})`,
      type: 'leave',
    })

    if (parsed.status && (parsed.status === 'approved' || parsed.status === 'declined') && targetMember?.userId) {
      void dispatchNotification({
        workspaceId: ctx.workspace._id,
        recipientUserIds: [targetMember.userId],
        title: `Leave Request ${parsed.status === 'approved' ? 'Approved' : 'Declined'}`,
        detail: `Your ${leave.leaveType} leave (${leave.startDate} to ${leave.endDate}) was ${parsed.status} by ${ctx.user.name}.`,
        href: '/attendance',
        category: 'attendance',
        priority: parsed.status === 'approved' ? 'normal' : 'high',
        eventType: `leave_${parsed.status}`,
        sendEmail: true,
        dedupeKey: `leave-${parsed.status}-${leave._id.toString()}`,
        excludeUserId: ctx.user._id,
      })
    }

    return ok({
      id: leave._id.toString(),
      status: leave.leaveStatus,
      leaveType: leave.leaveType,
      startDate: leave.startDate,
      endDate: leave.endDate,
      days: leave.days,
      reason: leave.reason,
      reviewedByName: leave.reviewedByName || '',
      reviewNote: leave.reviewNote || '',
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'attendance record')

    const record = await AttendanceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })
    if (!record) throw new ApiError('Record not found.', 404)

    const isSelf = record.membershipId.toString() === ctx.membership._id.toString()
    if (record.kind === 'leave') {
      if (!perms.canApproveLeave && !(isSelf && record.leaveStatus === 'pending')) {
        throw new ApiError('You can only delete your own pending leave requests.', 403)
      }
    } else if (!perms.canCorrectAttendance) {
      throw new ApiError('Only CEO, HR, or Managers can delete shift records.', 403)
    }

    await AttendanceModel.deleteOne({ _id: record._id, workspaceId: ctx.workspace._id })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: `deleted ${record.kind} record for`,
      target: `${record.memberName} (${record.kind === 'shift' ? record.date : record.startDate})`,
      type: 'leave',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
