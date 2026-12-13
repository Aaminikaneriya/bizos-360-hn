import type { Metadata } from 'next'
import { ActionsWorkspace } from '@/components/actions/actions-workspace'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'

export const metadata: Metadata = {
  title: 'Smart Action Center · BizOS 360',
  description: 'Triage prioritized alerts across overdue invoices, at-risk projects, leave approvals and client renewals.',
}

export default function ActionsPage() {
  return (
    <DashboardShell>
      <ActionsWorkspace />
    </DashboardShell>
  )
}
