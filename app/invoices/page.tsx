import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { InvoicesWorkspace } from '@/components/invoices/invoices-workspace'

export const metadata: Metadata = {
  title: 'Invoices & Payments · BizOS 360',
  description: 'Manage client invoices, multi-currency billing, payment tracking and overdue reminders.',
}

export default function InvoicesPage() {
  return (
    <DashboardShell>
      <InvoicesWorkspace />
    </DashboardShell>
  )
}
