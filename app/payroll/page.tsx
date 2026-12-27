import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { PayrollWorkspace } from '@/components/payroll/payroll-workspace'

export const metadata: Metadata = {
  title: 'Payroll · BizOS 360',
  description: 'Manage employee salaries, monthly and weekly payroll runs, taxes, approvals, payment statuses and PDF payslips.',
}

export default function PayrollPage() {
  return (
    <DashboardShell>
      <PayrollWorkspace />
    </DashboardShell>
  )
}
