'use client'

import { FolderX } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { toISODate } from '@/lib/tasks-data'
import { useProject } from '@/lib/projects-store'
import { LinkedTasksPanel } from './linked-tasks-panel'
import { ProjectHero } from './project-hero'
import { ActivityPanel, BudgetPanel, ClientPanel, MilestonesPanel, TeamPanel } from './project-panels'

export function ProjectDetailView({ id }: { id: string }) {
  const project = useProject(id)
  const [todayIso] = useState(() => toISODate(new Date()))

  if (!project) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-20 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
          <FolderX className="size-6" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h2 className="text-lg font-semibold text-foreground">Project not found</h2>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          This project may have been removed, or the link is incorrect.
        </p>
        <Link
          href="/projects"
          className="mt-1 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-all hover:-translate-y-px hover:shadow-(--shadow-lift)"
        >
          Back to projects
        </Link>
      </div>
    )
  }

  return (
    <>
      <ProjectHero project={project} todayIso={todayIso} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <MilestonesPanel project={project} />
          <LinkedTasksPanel project={project} todayIso={todayIso} />
          <ActivityPanel project={project} />
        </div>
        <div className="flex flex-col gap-6">
          <ClientPanel project={project} />
          <BudgetPanel project={project} />
          <TeamPanel project={project} />
        </div>
      </div>
    </>
  )
}
