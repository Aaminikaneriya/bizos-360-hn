import type mongoose from 'mongoose'
import {
  SHIFT_RULES,
  type AttendanceLeaveBalance,
  type AttendancePermissions,
  type AttendanceStatus,
  type LeaveType,
} from '@/lib/attendance-data'
import { AttendanceModel } from '@/lib/models/attendance'
import { getHrPermissions } from '@/lib/server/hr'
import type { AuthContext } from './auth'

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const ISO_MONTH_RE = /^\d{4}-\d{2}$/
export const HM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

export const DEFAULT_ATTENDANCE_ALLOWANCES = {
  casual: 12,
  sick: 10,
  paid: 15,
  annual: 20,
} as const

export function getAttendancePermissions(ctx: Pick<AuthContext, 'membership'>): AttendancePermissions {
  const hr = getHrPermissions(ctx)
  return {
    canViewAll: hr.canViewAll,
    canApproveLeave: hr.canApproveLeave,
    canCorrectAttendance: hr.canManageHr || ctx.membership.role === 'Manager',
    canManageHolidays: hr.canManageHr,
  }
}

export function isValidTimezone(tz?: string | null): tz is string {
  if (!tz || typeof tz !== 'string') return false
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export function resolveTimezone(memberTz?: string | null, workspaceTz?: string | null): string {
  if (isValidTimezone(memberTz)) return memberTz
  if (isValidTimezone(workspaceTz)) return workspaceTz
  return 'UTC'
}

export function getLocalDateAndTime(now: Date, timeZone: string): { dateIso: string; timeHm: string } {
  const tz = isValidTimezone(timeZone) ? timeZone : 'UTC'
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)

  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  const hourRaw = pick('hour')
  const hour = hourRaw === '24' ? '00' : hourRaw.padStart(2, '0')
  return {
    dateIso: `${pick('year')}-${pick('month')}-${pick('day')}`,
    timeHm: `${hour}:${pick('minute').padStart(2, '0')}`,
  }
}

export function parseHmToMinutes(hm: string): number | null {
  if (!HM_RE.test(hm)) return null
  const [h, m] = hm.split(':').map(Number)
  return h * 60 + m
}

export function diffMinutes(startHm: string, endHm: string): number {
  const s = parseHmToMinutes(startHm)
  const e = parseHmToMinutes(endHm)
  if (s === null || e === null) return 0
  return Math.max(0, e - s)
}

export function calculateNetWorkingMinutes(
  checkInAt: string,
  checkOutAt: string,
  breakMinutes = 0,
): number {
  if (!checkInAt || !checkOutAt) return 0
  const gross = diffMinutes(checkInAt, checkOutAt)
  return Math.max(0, gross - Math.max(0, Math.round(breakMinutes)))
}

export function determineShiftStatus({
  checkInAt,
  workingMinutes,
  hasCheckedOut,
  lateCutoffHm = SHIFT_RULES.lateCutoffHm,
  halfDayThresholdMinutes = SHIFT_RULES.halfDayThresholdMinutes,
}: {
  checkInAt: string
  workingMinutes: number
  hasCheckedOut: boolean
  lateCutoffHm?: string
  halfDayThresholdMinutes?: number
}): AttendanceStatus {
  if (!checkInAt) return 'Absent'
  if (hasCheckedOut && workingMinutes > 0 && workingMinutes < halfDayThresholdMinutes) {
    return 'Half-day'
  }
  const inMin = parseHmToMinutes(checkInAt)
  const cutMin = parseHmToMinutes(lateCutoffHm)
  if (inMin !== null && cutMin !== null && inMin > cutMin) {
    return 'Late'
  }
  return 'Present'
}

export function countInclusiveDays(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = Date.parse(`${endDate}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0
  return Math.round((end - start) / 86_400_000) + 1
}

export function countWeekdaysInRange(startDate: string, endDate: string, holidaySet?: Set<string>): number {
  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = Date.parse(`${endDate}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0
  let count = 0
  for (let ms = start; ms <= end; ms += 86_400_000) {
    const d = new Date(ms)
    const day = d.getUTCDay()
    const iso = d.toISOString().slice(0, 10)
    if (day !== 0 && day !== 6 && (!holidaySet || !holidaySet.has(iso))) {
      count += 1
    }
  }
  return count
}

export function getMonthBounds(monthYm: string): {
  startDate: string
  endDate: string
  daysInMonth: number
  allDates: string[]
} {
  const [yStr, mStr] = monthYm.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const allDates: string[] = []
  for (let d = 1; d <= daysInMonth; d += 1) {
    allDates.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  }
  return {
    startDate: allDates[0],
    endDate: allDates[allDates.length - 1],
    daysInMonth,
    allDates,
  }
}

export function computeAttendanceLeaveBalances(
  allowance:
    | {
        annual?: number
        casual?: number
        paid?: number
        sick?: number
      }
    | undefined,
  leaves: { leaveType?: string; leaveStatus?: string; days?: number; startDate?: string }[],
  year = new Date().getUTCFullYear(),
): AttendanceLeaveBalance[] {
  const yearPrefix = `${year}-`
  const specs: {
    type: AttendanceLeaveBalance['type']
    allocated: number | null
  }[] = [
    { type: 'Casual', allocated: Number(allowance?.casual ?? DEFAULT_ATTENDANCE_ALLOWANCES.casual) },
    { type: 'Sick', allocated: Number(allowance?.sick ?? DEFAULT_ATTENDANCE_ALLOWANCES.sick) },
    { type: 'Paid', allocated: Number(allowance?.paid ?? DEFAULT_ATTENDANCE_ALLOWANCES.paid) },
    { type: 'Annual', allocated: Number(allowance?.annual ?? DEFAULT_ATTENDANCE_ALLOWANCES.annual) },
    { type: 'Unpaid', allocated: null },
  ]

  return specs.map(({ type, allocated }) => {
    const relevant = leaves.filter(
      (l) => l.leaveType === type && (!l.startDate || l.startDate.startsWith(yearPrefix)),
    )
    const used = relevant
      .filter((l) => l.leaveStatus === 'approved')
      .reduce((sum, l) => sum + Number(l.days || 0), 0)
    const pending = relevant
      .filter((l) => l.leaveStatus === 'pending')
      .reduce((sum, l) => sum + Number(l.days || 0), 0)

    return {
      type,
      allocated,
      used,
      pending,
      remaining: allocated === null ? null : Math.max(0, allocated - used),
    }
  })
}

export async function findOverlappingLeave({
  workspaceId,
  membershipId,
  startDate,
  endDate,
  excludeId,
}: {
  workspaceId: mongoose.Types.ObjectId | string
  membershipId: mongoose.Types.ObjectId | string
  startDate: string
  endDate: string
  excludeId?: mongoose.Types.ObjectId | string
}) {
  const filter: Record<string, unknown> = {
    workspaceId,
    membershipId,
    kind: 'leave',
    leaveStatus: { $in: ['pending', 'approved'] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  }
  if (excludeId) {
    filter._id = { $ne: excludeId }
  }
  return AttendanceModel.findOne(filter).select('startDate endDate leaveType leaveStatus').lean()
}

export function isTrackedBalanceLeaveType(type?: string | null): type is LeaveType {
  return type === 'Casual' || type === 'Sick' || type === 'Paid' || type === 'Annual'
}
