import { z } from 'zod'
import { AttendanceModel } from '@/lib/models/attendance'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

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
    kind: z.literal('leave'),
    membershipId: z.string().optional(),
    leaveType: z.enum(['Annual', 'Sick', 'Remote Work', 'Parental', 'Personal']),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    reason: z.string().trim().min(3, 'Provide a brief reason or handover note.').max(500),
  }),
])

function diffMinutes(startHm: string, endHm: string) {
  const [sh, sm] = startHm.split(':').map(Number)
  const [eh, em] = endHm.split(':').map(Number)
  if (Number.isNaN(sh) || Number.isNaN(eh)) return 0
  return Math.max(0, eh * 60 + em - (sh * 60 + sm))
}

export async function GET() {
  try {
    const ctx = await requireAuth()
    const todayIso = new Date().toISOString().slice(0, 10)
    const monthPrefix = todayIso.slice(0, 7)

    const [records, members] = await Promise.all([
      AttendanceModel.find({ workspaceId: ctx.workspace._id }).sort({ createdAt: -1 }).lean(),
      MembershipModel.find({ workspaceId: ctx.workspace._id }).lean(),
    ])

    const shifts = records.filter((r) => r.kind === 'shift')
    const leaves = records.filter((r) => r.kind === 'leave')

    const todayShifts = shifts.filter((s) => s.date === todayIso)
    const monthShifts = shifts.filter((s) => s.date.startsWith(monthPrefix))

    const roster = members.map((m) => {
      const todayShift = todayShifts.find((s) => s.membershipId.toString() === m._id.toString())
      return {
        memberId: m._id.toString(),
        memberName: m.name,
        memberInitials: m.initials,
        mode: todayShift?.mode || (m.status === 'On Leave' ? 'On Leave' : m.status === 'Remote' ? 'Remote' : 'In Office'),
        checkIn: todayShift?.checkInAt || '—',
        checkOut: todayShift?.checkOutAt || '',
        workingMinutes: todayShift?.workingMinutes || 0,
        location: todayShift?.location || m.location || 'Office',
      }
    })

    const monthlySummary = members.map((m) => {
      const mShifts = monthShifts.filter((s) => s.membershipId.toString() === m._id.toString())
      const totalMins = mShifts.reduce((sum, s) => sum + (s.workingMinutes || 0), 0)
      return {
        memberId: m._id.toString(),
        memberName: m.name,
        daysLogged: mShifts.length,
        totalHours: Number((totalMins / 60).toFixed(1)),
      }
    })

    const myTodayShift = todayShifts.find((s) => s.membershipId.toString() === ctx.membership._id.toString())

    return ok({
      todayIso,
      myShift: myTodayShift
        ? {
            id: myTodayShift._id.toString(),
            mode: myTodayShift.mode,
            checkInAt: myTodayShift.checkInAt,
            checkOutAt: myTodayShift.checkOutAt,
            workingMinutes: myTodayShift.workingMinutes,
          }
        : null,
      roster,
      history: shifts.slice(0, 20).map((s) => ({
        id: s._id.toString(),
        memberId: s.membershipId.toString(),
        memberName: s.memberName,
        memberInitials: s.memberInitials,
        date: s.date,
        mode: s.mode,
        checkInAt: s.checkInAt,
        checkOutAt: s.checkOutAt,
        workingMinutes: s.workingMinutes,
        location: s.location,
      })),
      monthlySummary,
      leaves: leaves.map((l) => ({
        id: l._id.toString(),
        memberId: l.membershipId.toString(),
        memberName: l.memberName,
        memberInitials: l.memberInitials,
        type: l.leaveType,
        startDate: l.startDate,
        endDate: l.endDate,
        days: l.days,
        reason: l.reason,
        status: l.leaveStatus,
        overlapNote: l.overlapNote || undefined,
        submittedAt: l.createdAt ? new Date(l.createdAt).toISOString().slice(0, 10) : todayIso,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const parsed = postAttendanceSchema.parse(await request.json())
    const now = new Date()
    const todayIso = now.toISOString().slice(0, 10)
    const nowHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

    if (parsed.kind === 'check_in') {
      let shift = await AttendanceModel.findOne({
        workspaceId: ctx.workspace._id,
        membershipId: ctx.membership._id,
        kind: 'shift',
        date: todayIso,
      })

      if (shift) {
        shift.mode = parsed.mode
        if (!shift.checkInAt) shift.checkInAt = nowHm
        shift.location = parsed.location || ctx.membership.location || 'Office'
        await shift.save()
      } else {
        shift = await AttendanceModel.create({
          workspaceId: ctx.workspace._id,
          membershipId: ctx.membership._id,
          memberName: ctx.membership.name,
          memberInitials: ctx.membership.initials,
          kind: 'shift',
          date: todayIso,
          mode: parsed.mode,
          checkInAt: nowHm,
          location: parsed.location || ctx.membership.location || 'Office',
        })
      }

      await MembershipModel.updateOne(
        { _id: ctx.membership._id },
        { $set: { status: parsed.mode === 'Remote' ? 'Remote' : 'Active' } },
      )

      return created({ shiftId: shift._id.toString(), checkInAt: shift.checkInAt, mode: shift.mode })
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
      shift.checkOutAt = nowHm
      shift.workingMinutes = Math.max(15, diffMinutes(shift.checkInAt, nowHm))
      await shift.save()

      return ok({ checkOutAt: shift.checkOutAt, workingMinutes: shift.workingMinutes })
    }

    // Leave request
    if (parsed.endDate < parsed.startDate) {
      throw new ApiError('End date must be on or after start date.', 400)
    }

    const targetMember =
      parsed.membershipId && ['Owner', 'Admin', 'Manager'].includes(ctx.membership.role)
        ? await MembershipModel.findOne({ _id: parsed.membershipId, workspaceId: ctx.workspace._id })
        : ctx.membership
    if (!targetMember) throw new ApiError('Team member not found.', 404)

    const days = Math.max(
      1,
      Math.round((Date.parse(`${parsed.endDate}T00:00:00Z`) - Date.parse(`${parsed.startDate}T00:00:00Z`)) / 86_400_000) + 1,
    )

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
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: targetMember.name,
      actorInitials: targetMember.initials,
      action: `requested ${parsed.leaveType.toLowerCase()} leave for`,
      target: `${parsed.startDate} – ${parsed.endDate}`,
      type: 'leave',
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
        submittedAt: todayIso,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
