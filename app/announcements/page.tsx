import type { Metadata } from 'next'
import { AnnouncementsWorkspace } from '@/components/announcements/announcements-workspace'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'

export const metadata: Metadata = {
  title: 'Announcements · BizOS 360',
  description: 'Company-wide updates, operational reminders, client wins and policy notices.',
}

export default function AnnouncementsPage() {
  return (
    <DashboardShell>
      <AnnouncementsWorkspace />
    </DashboardShell>
  )
}
