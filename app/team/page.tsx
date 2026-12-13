import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { TeamWorkspace } from '@/components/team/team-workspace'

export const metadata: Metadata = {
  title: 'Team · BizOS 360',
  description: 'Manage team directory, departments, weekly capacity and availability across regions.',
}

export default function TeamPage() {
  return (
    <DashboardShell>
      <TeamWorkspace />
    </DashboardShell>
  )
}
