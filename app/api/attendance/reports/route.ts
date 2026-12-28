import { NextResponse } from 'next/server'
import type { AttendanceReportRow, DepartmentAttendanceRow } from '@/lib/attendance-data'
import { AttendanceModel } from '@/lib/models/attendance'
import { HolidayModel } from '@/lib/models/holiday'
import { MembershipModel } from '@/lib/models/membership'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import {
  ISO_MONTH_RE,
  countWeekdaysInRange,
  getAttendancePermissions,
  getLocalDateAndTime,
  getMonthBounds,
  resolveTimezone,
} from '@/lib/server/attendance'

function csvCell(val: unknown) {
  const s = String(val ?? '')
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    const { searchParams } = new URL(request.url)

    const now = new Date()
    const workspaceTz = ctx.workspace.locale?.timezone || 'UTC'
    const { dateIso: wsTodayIso } = getLocalDateAndTime(now, workspaceTz)
    const rawMonth = searchParams.get('month') || ''
    const monthYm = ISO_MONTH_RE.test(rawMonth) ? rawMonth : wsTodayIso.slice(0, 7)
    const departmentFilter = searchParams.get('department') || 'all'
    const format = searchParams.get('format') || 'json'

    const { startDate, endDate, allDates } = getMonthBounds(monthYm)

    const memberFilter: Record<string, unknown> = perms.canViewAll
      ? { workspaceId: ctx.workspace._id, status: { $nin: ['Resigned', 'Inactive'] } }
      : { _id: ctx.membership._id, workspaceId: ctx.workspace._id }
    if (departmentFilter !== 'all' && perms.canViewAll) {
      memberFilter.department = departmentFilter
    }

    const [members, shifts, leaves, holidays] = await Promise.all([
      MembershipModel.find(memberFilter).sort({ name: 1 }).lean(),
      AttendanceModel.find({
        workspaceId: ctx.workspace._id,
        kind: 'shift',
        date: { $gte: startDate, $lte: endDate },
        ...(perms.canViewAll ? {} : { membershipId: ctx.membership._id }),
      }).lean(),
      AttendanceModel.find({
        workspaceId: ctx.workspace._id,
        kind: 'leave',
        leaveStatus: 'approved',
        startDate: { $lte: endDate },
        endDate: { $gte: startDate },
        ...(perms.canViewAll ? {} : { membershipId: ctx.membership._id }),
      }).lean(),
      HolidayModel.find({
        workspaceId: ctx.workspace._id,
        date: { $gte: startDate, $lte: endDate },
      }).lean(),
    ])

    const holidaySet = new Set(holidays.map((h) => h.date))
    const cutoffDate = endDate < wsTodayIso ? endDate : wsTodayIso
    const workingDaysElapsed =
      startDate > wsTodayIso ? 0 : Math.max(1, countWeekdaysInRange(startDate, cutoffDate, holidaySet))
    const totalWorkingDays = Math.max(1, countWeekdaysInRange(startDate, endDate, holidaySet))

    // Calendar matrix per date
    const calendar = allDates.map((date) => {
      const dow = new Date(`${date}T00:00:00Z`).getUTCDay()
      const isWeekend = dow === 0 || dow === 6
      const holiday = holidays.find((h) => h.date === date)
      const dayShifts = shifts.filter((s) => s.date === date)
      const dayLeaves = leaves.filter((l) => l.startDate <= date && l.endDate >= date)

      return {
        date,
        isWeekend,
        holidayName: holiday?.name || '',
        presentCount: dayShifts.filter((s) => s.attendanceStatus === 'Present').length,
        lateCount: dayShifts.filter((s) => s.attendanceStatus === 'Late').length,
        halfDayCount: dayShifts.filter((s) => s.attendanceStatus === 'Half-day').length,
        absentCount: dayShifts.filter((s) => s.attendanceStatus === 'Absent').length,
        leaveCount: dayLeaves.length,
        entries: dayShifts.slice(0, 20).map((s) => ({
          memberId: s.membershipId.toString(),
          memberName: s.memberName,
          status: s.attendanceStatus || 'Present',
          checkInAt: s.checkInAt,
          checkOutAt: s.checkOutAt,
          workingMinutes: Number(s.workingMinutes || 0),
        })),
      }
    })

    // Employee-wise report
    const employeeReport: AttendanceReportRow[] = members.map((m) => {
      const mId = m._id.toString()
      const mShifts = shifts.filter((s) => s.membershipId.toString() === mId)
      const presentDays = mShifts.filter((s) => s.attendanceStatus === 'Present').length
      const lateDays = mShifts.filter((s) => s.attendanceStatus === 'Late').length
      const halfDays = mShifts.filter((s) => s.attendanceStatus === 'Half-day').length
      const explicitAbsent = mShifts.filter((s) => s.attendanceStatus === 'Absent').length

      // Count approved leave weekdays in this month
      let leaveDays = 0
      for (const l of leaves.filter((row) => row.membershipId.toString() === mId)) {
        const ls = l.startDate > startDate ? l.startDate : startDate
        const le = l.endDate < endDate ? l.endDate : endDate
        leaveDays += countWeekdaysInRange(ls, le, holidaySet)
      }

      const attendedDays = presentDays + lateDays + halfDays * 0.5
      const absentDays = Math.max(
        explicitAbsent,
        workingDaysElapsed > 0
          ? Math.max(0, workingDaysElapsed - presentDays - lateDays - halfDays - leaveDays)
          : 0,
      )
      const totalMins = mShifts.reduce((sum, s) => sum + Number(s.workingMinutes || 0), 0)
      const totalBreakMinutes = mShifts.reduce((sum, s) => sum + Number(s.breakMinutes || 0), 0)
      const denom = Math.max(1, workingDaysElapsed - leaveDays)
      const attendancePct =
        workingDaysElapsed === 0 ? 100 : Math.min(100, Math.round((attendedDays / denom) * 100))

      return {
        memberId: mId,
        memberName: m.name,
        memberInitials: m.initials,
        department: m.department || 'Operations',
        timezone: resolveTimezone(m.timezone, workspaceTz),
        presentDays,
        lateDays,
        halfDays,
        absentDays,
        leaveDays,
        workingDays: totalWorkingDays,
        totalHours: Number((totalMins / 60).toFixed(1)),
        totalBreakMinutes,
        attendancePct,
      }
    })

    // Department-wise report
    const deptMap = new Map<string, DepartmentAttendanceRow & { pctSum: number }>()
    for (const m of members) {
      const mId = m._id.toString()
      const dept = m.department || 'Operations'
      const cur = deptMap.get(dept) ?? {
        department: dept,
        headcount: 0,
        presentToday: 0,
        lateToday: 0,
        absentToday: 0,
        onLeaveToday: 0,
        monthlyAttendancePct: 0,
        totalHours: 0,
        pctSum: 0,
      }
      cur.headcount += 1

      const tz = resolveTimezone(m.timezone, workspaceTz)
      const { dateIso: localToday } = getLocalDateAndTime(now, tz)
      const todayShift = shifts.find((s) => s.membershipId.toString() === mId && s.date === localToday)
      const leaveToday = leaves.find(
        (l) => l.membershipId.toString() === mId && l.startDate <= localToday && l.endDate >= localToday,
      )

      if (todayShift) {
        if (todayShift.attendanceStatus === 'Late') {
          cur.presentToday += 1
          cur.lateToday += 1
        } else if (todayShift.attendanceStatus === 'Absent') {
          cur.absentToday += 1
        } else {
          cur.presentToday += 1
        }
      } else if (leaveToday || m.status === 'On Leave') {
        cur.onLeaveToday += 1
      } else {
        cur.absentToday += 1
      }

      const empRow = employeeReport.find((r) => r.memberId === mId)
      if (empRow) {
        cur.totalHours = Number((cur.totalHours + empRow.totalHours).toFixed(1))
        cur.pctSum += empRow.attendancePct
      }
      deptMap.set(dept, cur)
    }

    const departmentReport: DepartmentAttendanceRow[] = Array.from(deptMap.values())
      .map(({ pctSum, ...rest }) => ({
        ...rest,
        monthlyAttendancePct: rest.headcount > 0 ? Math.round(pctSum / rest.headcount) : 0,
      }))
      .sort((a, b) => b.headcount - a.headcount)

    if (format === 'csv') {
      const headers = [
        'Employee',
        'Department',
        'Timezone',
        'Present Days',
        'Late Days',
        'Half Days',
        'Absent Days',
        'Leave Days',
        'Break (min)',
        'Total Hours',
        'Attendance %',
      ]
      const lines = [
        headers.join(','),
        ...employeeReport.map((r) =>
          [
            csvCell(r.memberName),
            csvCell(r.department),
            csvCell(r.timezone),
            r.presentDays,
            r.lateDays,
            r.halfDays,
            r.absentDays,
            r.leaveDays,
            r.totalBreakMinutes,
            r.totalHours,
            `${r.attendancePct}%`,
          ].join(','),
        ),
      ]
      return new NextResponse(lines.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="attendance-report-${monthYm}.csv"`,
        },
      })
    }

    return ok({
      month: monthYm,
      totalWorkingDays,
      workingDaysElapsed,
      calendar,
      employeeReport,
      departmentReport,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
