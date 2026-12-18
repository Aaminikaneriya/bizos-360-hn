import type { Metadata } from 'next'
import { AttendanceWorkspace } from '@/components/attendance/attendance-workspace'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'

export const metadata: Metadata = {
  title: 'Attendance & Leave · BizOS 360',
  description: 'Track daily team presence, approve leave requests and manage regional public holidays.',
}

export default function AttendancePage() {
  return (
    <DashboardShell>
      <AttendanceWorkspace />
    </DashboardShell>
  )
}
