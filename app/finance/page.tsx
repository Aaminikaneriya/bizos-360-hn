import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { FinanceWorkspace } from '@/components/finance/finance-workspace'

export const metadata: Metadata = {
  title: 'Finance · BizOS 360',
  description: 'Manage expenses, income, cashflow ledger, category budgets and monthly/yearly profit summaries.',
}

export default function FinancePage() {
  return (
    <DashboardShell>
      <FinanceWorkspace />
    </DashboardShell>
  )
}
