import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { HrWorkspace } from '@/components/hr/hr-workspace'

export const metadata: Metadata = {
  title: 'HR & Employees · BizOS 360',
  description: 'Unified employee directory, onboarding/offboarding checklists, leave balances, documents, performance reviews, and Payroll sync.',
}

export default function HrPage() {
  return (
    <DashboardShell>
      <HrWorkspace />
    </DashboardShell>
  )
}
