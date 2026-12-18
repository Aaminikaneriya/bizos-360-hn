import type { Metadata } from 'next'
import { CrmWorkspace } from '@/components/crm/crm-workspace'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'

export const metadata: Metadata = {
  title: 'Clients & CRM · BizOS 360',
  description: 'Manage your clients, leads and business relationships.',
}

export default function ClientsPage() {
  return (
    <DashboardShell>
      <CrmWorkspace />
    </DashboardShell>
  )
}
