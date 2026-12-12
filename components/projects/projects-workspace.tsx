'use client'

import { FolderSearch } from 'lucide-react'
import { useMemo, useState } from 'react'
import { getMember, toISODate } from '@/lib/tasks-data'
import { getClient, type Project, type ProjectView } from '@/lib/projects-data'
import { addProject, useProjects } from '@/lib/projects-store'
import { ProjectCard } from './project-card'
import { ProjectFormDialog, type ProjectDraft } from './project-form-dialog'
import { ProjectListView } from './project-list-view'
import { ProjectStats } from './project-stats'
import { emptyProjectFilters, ProjectToolbar, type ProjectFilters } from './project-toolbar'
import { ProjectsHeader } from './projects-header'

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

function buildProject(draft: ProjectDraft, existing: Project[]): Project {
  const base = slugify(draft.name) || 'project'
  let id = base
  for (let n = 2; existing.some((p) => p.id === id); n++) id = `${base}-${n}`
  const nextCode = Math.max(...existing.map((p) => Number(p.code.replace(/\D/g, '')) || 0)) + 1

  return {
    ...draft,
    id,
    code: `PRJ-${nextCode}`,
    description: draft.description || 'No description yet.',
    teamIds: [draft.managerId],
    spent: 0,
    progress: draft.status === 'completed' ? 100 : 0,
    milestones: [
      { id: 'm1', title: 'Project kickoff', date: draft.startDate, state: 'current' },
      { id: 'm2', title: 'Final delivery', date: draft.deadline, state: draft.status === 'completed' ? 'done' : 'upcoming' },
    ],
    activity: [{ id: 'a1', memberId: draft.managerId, action: 'created the project for', target: getClient(draft.clientId).name, time: 'Just now' }],
    budgetLines: [],
  }
}

function matches(project: Project, query: string, filters: ProjectFilters) {
  if (filters.status !== 'all' && project.status !== filters.status) return false
  if (filters.priority !== 'all' && project.priority !== filters.priority) return false
  if (filters.client !== 'all' && project.clientId !== filters.client) return false
  if (filters.manager !== 'all' && project.managerId !== filters.manager) return false
  if (!query) return true
  const haystack = [project.name, project.code, getClient(project.clientId).name, getMember(project.managerId).name, project.description]
    .join(' ')
    .toLowerCase()
  return haystack.includes(query)
}

export function ProjectsWorkspace() {
  const projects = useProjects()
  const [todayIso] = useState(() => toISODate(new Date()))
  const [view, setView] = useState<ProjectView>('grid')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<ProjectFilters>(emptyProjectFilters)
  const [creating, setCreating] = useState(false)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return projects.filter((p) => matches(p, q, filters))
  }, [projects, query, filters])

  return (
    <>
      <ProjectsHeader projects={projects} onCreate={() => setCreating(true)} />
      <ProjectStats projects={projects} />
      <ProjectToolbar
        view={view}
        onViewChange={setView}
        query={query}
        onQueryChange={setQuery}
        filters={filters}
        onFiltersChange={setFilters}
        resultCount={visible.length}
        totalCount={projects.length}
      />

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
            <FolderSearch className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h3 className="text-base font-semibold text-foreground">No projects match</h3>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            Try a different search term or clear the filters to see the full portfolio.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setFilters(emptyProjectFilters)
            }}
            className="mt-1 inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:border-primary/30 hover:bg-secondary/50"
          >
            Clear filters
          </button>
        </div>
      ) : view === 'grid' ? (
        <section aria-label="Projects" className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {visible.map((p, i) => (
            <ProjectCard key={p.id} project={p} todayIso={todayIso} delay={300 + Math.min(i, 8) * 40} />
          ))}
        </section>
      ) : (
        <ProjectListView projects={visible} todayIso={todayIso} />
      )}

      <ProjectFormDialog
        open={creating}
        onOpenChange={setCreating}
        todayIso={todayIso}
        onSubmit={(draft) => addProject(buildProject(draft, projects))}
      />
    </>
  )
}
