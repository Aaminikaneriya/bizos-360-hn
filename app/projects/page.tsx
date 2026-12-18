import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { ProjectsWorkspace } from '@/components/projects/projects-workspace'

export const metadata: Metadata = {
  title: 'Projects — BizOS 360',
  description: 'Track scope, budgets, milestones and delivery across every client project.',
}

export default function ProjectsPage() {
  return (
    <DashboardShell>
      <ProjectsWorkspace />
    </DashboardShell>
  )
}
