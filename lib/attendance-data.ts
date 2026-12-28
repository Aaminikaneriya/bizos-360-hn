export const leaveTypes = [
  'Casual',
  'Sick',
  'Paid',
  'Unpaid',
  'Annual',
  'Remote Work',
  'Parental',
  'Personal',
] as const
export type LeaveType = (typeof leaveTypes)[number]

/** Primary leave types shown first in new request forms */
export const primaryLeaveTypes: LeaveType[] = ['Casual', 'Sick', 'Paid', 'Unpaid']

export const leaveStatuses = ['pending', 'approved', 'declined', 'cancelled'] as const
export type LeaveStatus = (typeof leaveStatuses)[number]

export const attendanceModes = ['In Office', 'Remote', 'On Leave'] as const
export type AttendanceMode = (typeof attendanceModes)[number]

export const attendanceStatuses = ['Present', 'Late', 'Half-day', 'Absent', 'On Leave'] as const
export type AttendanceStatus = (typeof attendanceStatuses)[number]

export const SHIFT_RULES = {
  lateCutoffHm: '09:30', // Local employee timezone cutoff for "Late"
  halfDayThresholdMinutes: 240, // Under 4h logged on checkout => "Half-day"
  fullDayMinutes: 480, // 8h standard day
} as const

export type LeaveRequest = {
  id: string
  memberId: string
  memberName?: string
  memberInitials?: string
  department?: string
  type: LeaveType
  startDate: string
  endDate: string
  days: number
  reason: string
  status: LeaveStatus
  submittedAt: string
  reviewedByName?: string
  reviewNote?: string
  overlapNote?: string
}

export type AttendanceEntry = {
  memberId: string
  mode: AttendanceMode
  checkIn: string
  location: string
}

export type HolidayItem = {
  id: string
  name: string
  date: string
  region: string
  type: 'Public' | 'Company' | 'Optional'
}

export type AttendancePermissions = {
  canViewAll: boolean
  canApproveLeave: boolean
  canCorrectAttendance: boolean
  canManageHolidays: boolean
}

export type AttendanceLeaveBalance = {
  type: 'Casual' | 'Sick' | 'Paid' | 'Unpaid' | 'Annual'
  allocated: number | null // null => unlimited (Unpaid)
  used: number
  pending: number
  remaining: number | null
}

export type AttendanceReportRow = {
  memberId: string
  memberName: string
  memberInitials: string
  department: string
  timezone: string
  presentDays: number
  lateDays: number
  halfDays: number
  absentDays: number
  leaveDays: number
  workingDays: number
  totalHours: number
  totalBreakMinutes: number
  attendancePct: number
}

export type DepartmentAttendanceRow = {
  department: string
  headcount: number
  presentToday: number
  lateToday: number
  absentToday: number
  onLeaveToday: number
  monthlyAttendancePct: number
  totalHours: number
}
