import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { ProjectDetailView } from '@/components/projects/detail/project-detail-view'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Project Details — Projects — BizOS 360',
  description: 'Project overview, milestones, budget, linked tasks and team.',
}

type Props = { params: Promise<{ id: string }> }

export default async function ProjectDetailPage({ params }: Props) {
  const { id } = await params
  return (
    <DashboardShell>
      <ProjectDetailView id={id} />
    </DashboardShell>
  )
}
