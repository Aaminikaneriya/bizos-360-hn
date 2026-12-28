import { z } from 'zod'
import { leaveTypes } from '@/lib/attendance-data'
import { AttendanceModel } from '@/lib/models/attendance'
import { EmployeeProfileModel } from '@/lib/models/employee-profile'
import { HolidayModel } from '@/lib/models/holiday'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification, getWorkspaceUserIdsByRoles } from '@/lib/server/notifications'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  calculateNetWorkingMinutes,
  computeAttendanceLeaveBalances,
  countInclusiveDays,
  countWeekdaysInRange,
  determineShiftStatus,
  diffMinutes,
  findOverlappingLeave,
  getAttendancePermissions,
  getLocalDateAndTime,
  isTrackedBalanceLeaveType,
  resolveTimezone,
} from '@/lib/server/attendance'

const postAttendanceSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('check_in'),
    mode: z.enum(['In Office', 'Remote']).default('In Office'),
    location: z.string().trim().max(120).optional(),
  }),
  z.object({
    kind: z.literal('check_out'),
  }),
  z.object({
    kind: z.literal('break_start'),
  }),
  z.object({
    kind: z.literal('break_end'),
  }),
  z.object({
    kind: z.literal('leave'),
    membershipId: z.string().optional(),
    leaveType: z.enum(leaveTypes),
    startDate: z.string().regex(ISO_DATE_RE, 'Start date must be YYYY-MM-DD.'),
    endDate: z.string().regex(ISO_DATE_RE, 'End date must be YYYY-MM-DD.'),
    reason: z.string().trim().min(3, 'Provide a brief reason or handover note.').max(500),
  }),
])

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    const { searchParams } = new URL(request.url)
    const memberFilterParam = searchParams.get('memberId')

    const now = new Date()
    const workspaceTz = ctx.workspace.locale?.timezone || 'UTC'
    const myTz = resolveTimezone(ctx.membership.timezone, workspaceTz)
    const { dateIso: myTodayIso } = getLocalDateAndTime(now, myTz)
    const { dateIso: wsTodayIso } = getLocalDateAndTime(now, workspaceTz)
    const monthPrefix = wsTodayIso.slice(0, 7)
    const year = Number(wsTodayIso.slice(0, 4))

    const memberQuery: Record<string, unknown> = perms.canViewAll
      ? { workspaceId: ctx.workspace._id }
      : { _id: ctx.membership._id, workspaceId: ctx.workspace._id }

    const recordQuery: Record<string, unknown> = perms.canViewAll
      ? { workspaceId: ctx.workspace._id }
      : { workspaceId: ctx.workspace._id, membershipId: ctx.membership._id }

    if (memberFilterParam && perms.canViewAll) {
      recordQuery.membershipId = assertValidObjectId(memberFilterParam, 'team member')
    }

    const [records, members, profiles, holidays] = await Promise.all([
      AttendanceModel.find(recordQuery).sort({ date: -1, createdAt: -1 }).lean(),
      MembershipModel.find(memberQuery).sort({ name: 1 }).lean(),
      EmployeeProfileModel.find(
        perms.canViewAll
          ? { workspaceId: ctx.workspace._id }
          : { workspaceId: ctx.workspace._id, membershipId: ctx.membership._id },
      )
        .select('membershipId leaveAllowance')
        .lean(),
      HolidayModel.find({
        workspaceId: ctx.workspace._id,
        date: { $gte: wsTodayIso },
      })
        .sort({ date: 1 })
        .limit(12)
        .lean(),
    ])

    const allShifts = records.filter((r) => r.kind === 'shift')
    const allLeaves = records.filter((r) => r.kind === 'leave')
    const monthShifts = allShifts.filter((s) => String(s.date || '').startsWith(monthPrefix))
    const activeMembers = members.filter((m) => m.status !== 'Resigned' && m.status !== 'Inactive')
    const memberById = new Map(members.map((m) => [m._id.toString(), m]))
    const profileByMember = new Map(profiles.map((p) => [p.membershipId.toString(), p]))

    // Determine each member's local "today" so roster respects employee timezone
    const roster = activeMembers.map((m) => {
      const mId = m._id.toString()
      const tz = resolveTimezone(m.timezone, workspaceTz)
      const { dateIso: localToday } = getLocalDateAndTime(now, tz)
      const todayShift = allShifts.find((s) => s.membershipId.toString() === mId && s.date === localToday)
      const approvedLeaveToday = allLeaves.find(
        (l) =>
          l.membershipId.toString() === mId &&
          l.leaveStatus === 'approved' &&
          l.startDate <= localToday &&
          l.endDate >= localToday,
      )

      const mode = todayShift?.mode || (approvedLeaveToday || m.status === 'On Leave' ? 'On Leave' : m.status === 'Remote' ? 'Remote' : 'In Office')
      const status = todayShift
        ? todayShift.attendanceStatus ||
          determineShiftStatus({
            checkInAt: todayShift.checkInAt,
            workingMinutes: todayShift.workingMinutes || 0,
            hasCheckedOut: Boolean(todayShift.checkOutAt),
          })
        : approvedLeaveToday || m.status === 'On Leave'
          ? 'On Leave'
          : 'Absent'

      return {
        memberId: mId,
        memberName: m.name,
        memberInitials: m.initials,
        department: m.department || 'Operations',
        timezone: tz,
        localDate: localToday,
        mode,
        status,
        checkIn: todayShift?.checkInAt || '—',
        checkOut: todayShift?.checkOutAt || '',
        breakMinutes: Number(todayShift?.breakMinutes || 0),
        onBreak: Boolean(todayShift?.activeBreakStartAt),
        workingMinutes: Number(todayShift?.workingMinutes || 0),
        location: todayShift?.location || m.location || 'Office',
      }
    })

    const monthlySummary = activeMembers.map((m) => {
      const mId = m._id.toString()
      const mShifts = monthShifts.filter((s) => s.membershipId.toString() === mId)
      const totalMins = mShifts.reduce((sum, s) => sum + Number(s.workingMinutes || 0), 0)
      const lateDays = mShifts.filter((s) => s.attendanceStatus === 'Late').length
      const halfDays = mShifts.filter((s) => s.attendanceStatus === 'Half-day').length
      const presentDays = mShifts.filter((s) =>
        ['Present', 'Late', 'Half-day'].includes(s.attendanceStatus || 'Present'),
      ).length
      const totalBreakMinutes = mShifts.reduce((sum, s) => sum + Number(s.breakMinutes || 0), 0)

      return {
        memberId: mId,
        memberName: m.name,
        department: m.department || 'Operations',
        daysLogged: mShifts.length,
        presentDays,
        lateDays,
        halfDays,
        totalBreakMinutes,
        totalHours: Number((totalMins / 60).toFixed(1)),
      }
    })

    const myTodayShift = allShifts.find(
      (s) => s.membershipId.toString() === ctx.membership._id.toString() && s.date === myTodayIso,
    )

    const myLeaves = allLeaves.filter((l) => l.membershipId.toString() === ctx.membership._id.toString())
    const myProfile = profileByMember.get(ctx.membership._id.toString())
    const leaveBalances = computeAttendanceLeaveBalances(myProfile?.leaveAllowance, myLeaves, year)

    // KPI summary
    const presentToday = roster.filter((r) => ['Present', 'Late', 'Half-day'].includes(r.status)).length
    const lateToday = roster.filter((r) => r.status === 'Late').length
    const onLeaveToday = roster.filter((r) => r.status === 'On Leave').length
    const absentToday = roster.filter((r) => r.status === 'Absent').length
    const pendingLeaves = allLeaves.filter((l) => l.leaveStatus === 'pending').length

    const holidaySet = new Set(holidays.map((h) => h.date))
    const elapsedWeekdays = Math.max(1, countWeekdaysInRange(`${monthPrefix}-01`, wsTodayIso, holidaySet))
    const totalExpectedMemberDays = Math.max(1, activeMembers.length * elapsedWeekdays)
    const totalPresentDays = monthlySummary.reduce((acc, row) => acc + row.presentDays, 0)
    const monthlyAttendancePct = Math.min(100, Math.round((totalPresentDays / totalExpectedMemberDays) * 100))

    return ok({
      todayIso: myTodayIso,
      workspaceTodayIso: wsTodayIso,
      timezone: myTz,
      permissions: perms,
      summary: {
        totalEmployees: activeMembers.length,
        presentToday,
        lateToday,
        absentToday,
        onLeaveToday,
        pendingLeaves,
        monthlyAttendancePct,
      },
      leaveBalances,
      myShift: myTodayShift
        ? {
            id: myTodayShift._id.toString(),
            date: myTodayShift.date,
            timezone: myTodayShift.timezone || myTz,
            mode: myTodayShift.mode,
            status: myTodayShift.attendanceStatus || 'Present',
            checkInAt: myTodayShift.checkInAt,
            checkOutAt: myTodayShift.checkOutAt,
            breakMinutes: Number(myTodayShift.breakMinutes || 0),
            activeBreakStartAt: myTodayShift.activeBreakStartAt || '',
            workingMinutes: Number(myTodayShift.workingMinutes || 0),
            isManualCorrection: Boolean(myTodayShift.isManualCorrection),
          }
        : null,
      roster,
      history: allShifts.slice(0, 60).map((s) => ({
        id: s._id.toString(),
        memberId: s.membershipId.toString(),
        memberName: s.memberName,
        memberInitials: s.memberInitials,
        department: memberById.get(s.membershipId.toString())?.department || 'Operations',
        date: s.date,
        timezone: s.timezone || 'UTC',
        mode: s.mode,
        status: s.attendanceStatus || 'Present',
        checkInAt: s.checkInAt,
        checkOutAt: s.checkOutAt,
        breakMinutes: Number(s.breakMinutes || 0),
        workingMinutes: Number(s.workingMinutes || 0),
        location: s.location,
        isManualCorrection: Boolean(s.isManualCorrection),
        correctedByName: s.correctedByName || '',
        correctionNote: s.correctionNote || '',
      })),
      monthlySummary,
      leaves: allLeaves.map((l) => ({
        id: l._id.toString(),
        memberId: l.membershipId.toString(),
        memberName: l.memberName,
        memberInitials: l.memberInitials,
        department: memberById.get(l.membershipId.toString())?.department || 'Operations',
        type: l.leaveType,
        startDate: l.startDate,
        endDate: l.endDate,
        days: l.days,
        reason: l.reason,
        status: l.leaveStatus,
        overlapNote: l.overlapNote || undefined,
        reviewedByName: l.reviewedByName || '',
        reviewNote: l.reviewNote || '',
        submittedAt: l.createdAt ? new Date(l.createdAt).toISOString().slice(0, 10) : wsTodayIso,
      })),
      holidays: holidays.map((h) => ({
        id: h._id.toString(),
        name: h.name,
        date: h.date,
        region: h.region,
        type: h.type,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    const parsed = postAttendanceSchema.parse(await request.json())

    const now = new Date()
    const tz = resolveTimezone(ctx.membership.timezone, ctx.workspace.locale?.timezone)
    const { dateIso: todayIso, timeHm: nowHm } = getLocalDateAndTime(now, tz)

    if (parsed.kind === 'check_in') {
      const existingShift = await AttendanceModel.findOne({
        workspaceId: ctx.workspace._id,
        membershipId: ctx.membership._id,
        kind: 'shift',
        date: todayIso,
      })

      if (existingShift && existingShift.checkInAt) {
        throw new ApiError(`Already checked in today (${todayIso}) at ${existingShift.checkInAt}.`, 409)
      }

      const status = determineShiftStatus({
        checkInAt: nowHm,
        workingMinutes: 0,
        hasCheckedOut: false,
      })

      const shift = await AttendanceModel.create({
        workspaceId: ctx.workspace._id,
        membershipId: ctx.membership._id,
        memberName: ctx.membership.name,
        memberInitials: ctx.membership.initials,
        kind: 'shift',
        date: todayIso,
        timezone: tz,
        mode: parsed.mode,
        attendanceStatus: status,
        checkInAt: nowHm,
        location: parsed.location || ctx.membership.location || 'Office',
      })

      await MembershipModel.updateOne(
        { _id: ctx.membership._id },
        { $set: { status: parsed.mode === 'Remote' ? 'Remote' : 'Active' } },
      )

      return created({
        shiftId: shift._id.toString(),
        date: todayIso,
        timezone: tz,
        checkInAt: shift.checkInAt,
        mode: shift.mode,
        status: shift.attendanceStatus,
      })
    }

    if (parsed.kind === 'break_start') {
      const shift = await AttendanceModel.findOne({
        workspaceId: ctx.workspace._id,
        membershipId: ctx.membership._id,
        kind: 'shift',
        date: todayIso,
      })
      if (!shift || !shift.checkInAt) {
        throw new ApiError('Check in first before starting a break.', 400)
      }
      if (shift.checkOutAt) {
        throw new ApiError('You have already checked out for today.', 400)
      }
      if (shift.activeBreakStartAt) {
        throw new ApiError(`A break is already active (started ${shift.activeBreakStartAt}).`, 409)
      }

      shift.activeBreakStartAt = nowHm
      shift.breaks.push({ startAt: nowHm, endAt: '', minutes: 0 } as typeof shift.breaks[number])
      await shift.save()

      return ok({ activeBreakStartAt: nowHm })
    }

    if (parsed.kind === 'break_end') {
      const shift = await AttendanceModel.findOne({
        workspaceId: ctx.workspace._id,
        membershipId: ctx.membership._id,
        kind: 'shift',
        date: todayIso,
      })
      if (!shift || !shift.activeBreakStartAt) {
        throw new ApiError('No active break to end.', 400)
      }

      const minutes = diffMinutes(shift.activeBreakStartAt, nowHm)
      const openBreak = [...shift.breaks].reverse().find((b) => !b.endAt)
      if (openBreak) {
        openBreak.endAt = nowHm
        openBreak.minutes = minutes
      }
      shift.breakMinutes = Number(shift.breakMinutes || 0) + minutes
      shift.activeBreakStartAt = ''
      await shift.save()

      return ok({ breakMinutes: shift.breakMinutes, endedAt: nowHm })
    }

    if (parsed.kind === 'check_out') {
      const shift = await AttendanceModel.findOne({
        workspaceId: ctx.workspace._id,
        membershipId: ctx.membership._id,
        kind: 'shift',
        date: todayIso,
      })
      if (!shift || !shift.checkInAt) {
        throw new ApiError('Check in first before checking out.', 400)
      }
      if (shift.checkOutAt) {
        throw new ApiError(`Already checked out today at ${shift.checkOutAt}.`, 409)
      }

      // Close any active break automatically on checkout
      if (shift.activeBreakStartAt) {
        const extraBreak = diffMinutes(shift.activeBreakStartAt, nowHm)
        const openBreak = [...shift.breaks].reverse().find((b) => !b.endAt)
        if (openBreak) {
          openBreak.endAt = nowHm
          openBreak.minutes = extraBreak
        }
        shift.breakMinutes = Number(shift.breakMinutes || 0) + extraBreak
        shift.activeBreakStartAt = ''
      }

      shift.checkOutAt = nowHm
      shift.workingMinutes = calculateNetWorkingMinutes(shift.checkInAt, nowHm, shift.breakMinutes || 0)
      shift.attendanceStatus = determineShiftStatus({
        checkInAt: shift.checkInAt,
        workingMinutes: shift.workingMinutes,
        hasCheckedOut: true,
      })
      await shift.save()

      return ok({
        checkOutAt: shift.checkOutAt,
        breakMinutes: shift.breakMinutes,
        workingMinutes: shift.workingMinutes,
        status: shift.attendanceStatus,
      })
    }

    // Leave request
    if (parsed.endDate < parsed.startDate) {
      throw new ApiError('End date must be on or after start date.', 400)
    }

    let targetMember = ctx.membership
    if (parsed.membershipId) {
      const targetId = assertValidObjectId(parsed.membershipId, 'team member')
      if (targetId.toString() !== ctx.membership._id.toString()) {
        if (!perms.canApproveLeave) {
          throw new ApiError('You can only submit leave requests for yourself.', 403)
        }
        const found = await MembershipModel.findOne({ _id: targetId, workspaceId: ctx.workspace._id })
        if (!found) throw new ApiError('Team member not found in this workspace.', 404)
        targetMember = found
      }
    }

    // Check overlapping leaves for the SAME employee (hard conflict -> 409)
    const overlap = await findOverlappingLeave({
      workspaceId: ctx.workspace._id,
      membershipId: targetMember._id,
      startDate: parsed.startDate,
      endDate: parsed.endDate,
    })
    if (overlap) {
      throw new ApiError(
        `Leave dates overlap with an existing ${overlap.leaveStatus} ${overlap.leaveType} leave (${overlap.startDate} to ${overlap.endDate}).`,
        409,
      )
    }

    const days = countInclusiveDays(parsed.startDate, parsed.endDate)
    if (days > 90) {
      throw new ApiError('Single leave request cannot exceed 90 days.', 400)
    }

    // Validate available leave balance for tracked types
    if (isTrackedBalanceLeaveType(parsed.leaveType)) {
      const year = Number(parsed.startDate.slice(0, 4))
      const [profile, existingLeaves] = await Promise.all([
        EmployeeProfileModel.findOne({ workspaceId: ctx.workspace._id, membershipId: targetMember._id })
          .select('leaveAllowance')
          .lean(),
        AttendanceModel.find({
          workspaceId: ctx.workspace._id,
          membershipId: targetMember._id,
          kind: 'leave',
          leaveType: parsed.leaveType,
          startDate: { $regex: `^${year}-` },
        })
          .select('leaveType leaveStatus days startDate')
          .lean(),
      ])
      const balances = computeAttendanceLeaveBalances(profile?.leaveAllowance, existingLeaves, year)
      const row = balances.find((b) => b.type === parsed.leaveType)
      if (row && row.remaining !== null && days > row.remaining) {
        throw new ApiError(
          `Insufficient ${parsed.leaveType} leave balance. Remaining: ${row.remaining} day(s), requested: ${days} day(s).`,
          400,
        )
      }
    }

    // Detect department overlap warning (soft note, non-blocking)
    const deptPeerLeave = await AttendanceModel.findOne({
      workspaceId: ctx.workspace._id,
      membershipId: { $ne: targetMember._id },
      kind: 'leave',
      leaveStatus: 'approved',
      startDate: { $lte: parsed.endDate },
      endDate: { $gte: parsed.startDate },
    })
      .select('memberName')
      .lean()

    const overlapNote = deptPeerLeave ? `Overlaps ${deptPeerLeave.memberName}'s approved leave` : ''

    const leave = await AttendanceModel.create({
      workspaceId: ctx.workspace._id,
      membershipId: targetMember._id,
      memberName: targetMember.name,
      memberInitials: targetMember.initials,
      kind: 'leave',
      leaveType: parsed.leaveType,
      startDate: parsed.startDate,
      endDate: parsed.endDate,
      days,
      reason: parsed.reason,
      leaveStatus: 'pending',
      overlapNote,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: `requested ${parsed.leaveType.toLowerCase()} leave for`,
      target: `${targetMember.name} (${parsed.startDate} – ${parsed.endDate})`,
      type: 'leave',
    })

    const approverIds = await getWorkspaceUserIdsByRoles(ctx.workspace._id, ['Owner', 'Admin', 'Manager'])
    void dispatchNotification({
      workspaceId: ctx.workspace._id,
      recipientUserIds: approverIds,
      title: `Leave Request: ${targetMember.name}`,
      detail: `${targetMember.name} requested ${days} day(s) of ${parsed.leaveType} leave (${parsed.startDate} to ${parsed.endDate}).`,
      href: '/attendance',
      category: 'attendance',
      priority: 'normal',
      eventType: 'leave_requested',
      sendEmail: true,
      dedupeKey: `leave-req-${leave._id.toString()}`,
      excludeUserId: ctx.user._id,
    })

    return created({
      leave: {
        id: leave._id.toString(),
        memberId: leave.membershipId.toString(),
        memberName: leave.memberName,
        memberInitials: leave.memberInitials,
        type: leave.leaveType,
        startDate: leave.startDate,
        endDate: leave.endDate,
        days: leave.days,
        reason: leave.reason,
        status: leave.leaveStatus,
        overlapNote: leave.overlapNote || undefined,
        submittedAt: todayIso,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
