import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { EmployeeProfileWorkspace } from '@/components/hr/employee-profile-workspace'

export const metadata: Metadata = {
  title: 'Employee Profile · BizOS 360',
  description: 'Complete employee HR profile including personal details, compensation, leave balance, documents, checklists, and performance reviews.',
}

export default async function HrEmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <DashboardShell>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-border bg-card" />}>
        <EmployeeProfileWorkspace membershipId={id} />
      </Suspense>
    </DashboardShell>
  )
}
