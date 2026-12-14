import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { OverviewWorkspace } from '@/components/dashboard/overview-workspace'

export const metadata: Metadata = {
  title: 'Overview · BizOS 360',
  description: 'Executive overview across clients, projects, tasks, revenue and smart action signals.',
}

export default function OverviewPage() {
  return (
    <DashboardShell>
      <OverviewWorkspace />
    </DashboardShell>
  )
}
