export const leaveTypes = ['Annual', 'Sick', 'Remote Work', 'Parental', 'Personal'] as const
export type LeaveType = (typeof leaveTypes)[number]

export const leaveStatuses = ['pending', 'approved', 'declined'] as const
export type LeaveStatus = (typeof leaveStatuses)[number]

export type LeaveRequest = {
  id: string
  memberId: string
  type: LeaveType
  startDate: string
  endDate: string
  days: number
  reason: string
  status: LeaveStatus
  submittedAt: string
  overlapNote?: string
}

export type AttendanceMode = 'In Office' | 'Remote' | 'On Leave'

export type AttendanceEntry = {
  memberId: string
  mode: AttendanceMode
  checkIn: string
  location: string
}

export const initialLeaveRequests: LeaveRequest[] = [
  {
    id: 'lr-1',
    memberId: 'tn',
    type: 'Annual',
    startDate: '2026-12-23',
    endDate: '2026-12-30',
    days: 6,
    reason: 'Year-end family travel to Cape Town.',
    status: 'pending',
    submittedAt: '2026-12-10',
    overlapNote: 'Overlaps Patient Portal UAT prep',
  },
  {
    id: 'lr-2',
    memberId: 'jm',
    type: 'Annual',
    startDate: '2026-12-24',
    endDate: '2026-12-31',
    days: 5,
    reason: 'Holiday break after Atlas Rebrand guidelines handoff.',
    status: 'pending',
    submittedAt: '2026-12-10',
    overlapNote: 'Overlaps year-end delivery window',
  },
  {
    id: 'lr-3',
    memberId: 'dv',
    type: 'Annual',
    startDate: '2026-12-28',
    endDate: '2027-01-02',
    days: 5,
    reason: 'New Year family visit; reachable for P1 incidents.',
    status: 'pending',
    submittedAt: '2026-12-09',
    overlapNote: '1 of 2 senior engineers',
  },
  {
    id: 'lr-4',
    memberId: 'mb',
    type: 'Personal',
    startDate: '2026-12-21',
    endDate: '2026-12-22',
    days: 2,
    reason: 'Relocation apartment handover.',
    status: 'pending',
    submittedAt: '2026-12-11',
  },
  {
    id: 'lr-5',
    memberId: 'cd',
    type: 'Remote Work',
    startDate: '2026-12-21',
    endDate: '2027-01-04',
    days: 10,
    reason: 'Working from Lyon during school holidays.',
    status: 'pending',
    submittedAt: '2026-12-11',
  },
  {
    id: 'lr-6',
    memberId: 'tm',
    type: 'Annual',
    startDate: '2026-12-09',
    endDate: '2026-12-16',
    days: 6,
    reason: 'Scheduled winter break.',
    status: 'approved',
    submittedAt: '2026-11-28',
  },
  {
    id: 'lr-7',
    memberId: 'ls',
    type: 'Sick',
    startDate: '2026-12-02',
    endDate: '2026-12-03',
    days: 2,
    reason: 'Medical appointment and recovery.',
    status: 'approved',
    submittedAt: '2026-12-02',
  },
  {
    id: 'lr-8',
    memberId: 'rk',
    type: 'Personal',
    startDate: '2026-11-20',
    endDate: '2026-11-20',
    days: 1,
    reason: 'Studio move.',
    status: 'declined',
    submittedAt: '2026-11-18',
  },
]

export const initialAttendanceRoster: AttendanceEntry[] = [
  { memberId: 'ao', mode: 'In Office', checkIn: '08:42', location: 'London HQ' },
  { memberId: 'jm', mode: 'In Office', checkIn: '09:05', location: 'San Francisco Studio' },
  { memberId: 'rk', mode: 'Remote', checkIn: '08:55', location: 'New York (Remote)' },
  { memberId: 'ls', mode: 'In Office', checkIn: '08:30', location: 'Berlin Hub' },
  { memberId: 'tn', mode: 'In Office', checkIn: '09:12', location: 'Johannesburg' },
  { memberId: 'pk', mode: 'In Office', checkIn: '08:50', location: 'London HQ' },
  { memberId: 'dv', mode: 'Remote', checkIn: '09:01', location: 'Austin (Remote)' },
  { memberId: 'mb', mode: 'In Office', checkIn: '08:47', location: 'Toronto Hub' },
  { memberId: 'tm', mode: 'On Leave', checkIn: '—', location: 'Annual Leave' },
  { memberId: 'cd', mode: 'Remote', checkIn: '09:15', location: 'Paris (Remote)' },
]

export const upcomingHolidays = [
  { date: 'Dec 25', name: 'Christmas Day', region: 'Global Offices' },
  { date: 'Dec 26', name: 'Boxing Day / St. Stephen’s', region: 'UK, CA, EU, ZA' },
  { date: 'Jan 01', name: 'New Year’s Day', region: 'Global Offices' },
  { date: 'Jan 18', name: 'MLK Jr. Day', region: 'United States' },
]
