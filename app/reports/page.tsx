import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { ReportsWorkspace } from '@/components/reports/reports-workspace'

export const metadata: Metadata = {
  title: 'Reports & Analytics · BizOS 360',
  description: 'Financial performance, operating margins, department utilization and project budget analytics.',
}

export default function ReportsPage() {
  return (
    <DashboardShell>
      <ReportsWorkspace />
    </DashboardShell>
  )
}
