import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { TasksWorkspace } from '@/components/tasks/tasks-workspace'

export const metadata: Metadata = {
  title: 'Tasks — BizOS 360',
  description: 'Plan, prioritise and track your team’s work in list, kanban and calendar views.',
}

export default function TasksPage() {
  return (
    <DashboardShell>
      <TasksWorkspace />
    </DashboardShell>
  )
}
