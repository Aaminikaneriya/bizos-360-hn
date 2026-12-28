import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { NotificationsWorkspace } from '@/components/notifications/notifications-workspace'

export const metadata: Metadata = {
  title: 'Notifications & Email · BizOS 360',
  description: 'Real-time workspace notifications, delivery preferences, and Resend email logs.',
}

export default function NotificationsPage() {
  return (
    <DashboardShell>
      <NotificationsWorkspace />
    </DashboardShell>
  )
}
