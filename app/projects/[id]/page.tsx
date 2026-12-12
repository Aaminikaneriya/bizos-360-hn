import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { ProjectDetailView } from '@/components/projects/detail/project-detail-view'
import { seedProjects } from '@/lib/projects-data'

type Props = { params: Promise<{ id: string }> }

export function generateStaticParams() {
  return seedProjects.map((p) => ({ id: p.id }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const project = seedProjects.find((p) => p.id === id)
  return {
    title: project ? `${project.name} — Projects — BizOS 360` : 'Project — BizOS 360',
    description: project?.description ?? 'Project overview, milestones, budget and team.',
  }
}

export default async function ProjectDetailPage({ params }: Props) {
  const { id } = await params
  return (
    <DashboardShell>
      <ProjectDetailView id={id} />
    </DashboardShell>
  )
}
