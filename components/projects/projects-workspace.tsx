'use client'

import { FolderSearch } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { apiFetch } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import {
  type ApiProject,
  type ProjectClientOption,
  type ProjectMemberOption,
  type ProjectView,
} from '@/lib/project-types'
import { toISODate } from '@/lib/tasks-data'
import { ProjectCard } from './project-card'
import { ProjectFormDialog, type ProjectDraft } from './project-form-dialog'
import { ProjectListView } from './project-list-view'
import { ProjectStats } from './project-stats'
import { emptyProjectFilters, ProjectToolbar, type ProjectFilters } from './project-toolbar'
import { ProjectsHeader } from './projects-header'

export function ProjectsWorkspace() {
  const { membership } = useSession()
  const [allProjects, setAllProjects] = useState<ApiProject[]>([])
  const [visibleProjects, setVisibleProjects] = useState<ApiProject[]>([])
  const [clients, setClients] = useState<ProjectClientOption[]>([])
  const [members, setMembers] = useState<ProjectMemberOption[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  const [todayIso] = useState(() => toISODate(new Date()))
  const [view, setView] = useState<ProjectView>('grid')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<ProjectFilters>(emptyProjectFilters)
  const [creating, setCreating] = useState(false)
  const { message, notify, dismiss } = useToast()

  const canCreate = Boolean(membership && ['Owner', 'Admin', 'Manager'].includes(membership.role))

  const loadPortfolio = useCallback(async (searchQuery: string, activeFilters: ProjectFilters) => {
    try {
      const params = new URLSearchParams({ sort: activeFilters.sort })
      if (searchQuery.trim()) params.set('q', searchQuery.trim())
      if (activeFilters.status !== 'all') params.set('status', activeFilters.status)
      if (activeFilters.priority !== 'all') params.set('priority', activeFilters.priority)
      if (activeFilters.client !== 'all') params.set('client', activeFilters.client)
      if (activeFilters.manager !== 'all') params.set('manager', activeFilters.manager)

      const isFiltered =
        Boolean(searchQuery.trim()) ||
        activeFilters.status !== 'all' ||
        activeFilters.priority !== 'all' ||
        activeFilters.client !== 'all' ||
        activeFilters.manager !== 'all'

      const filteredReq = apiFetch<{ projects: ApiProject[] }>(`/api/projects?${params.toString()}`)
      const allReq = isFiltered
        ? apiFetch<{ projects: ApiProject[] }>('/api/projects')
        : filteredReq

      const [filteredRes, allRes] = await Promise.all([filteredReq, allReq])
      setVisibleProjects(filteredRes.projects)
      setAllProjects(allRes.projects)
      setErrorMsg('')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load workspace projects.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ sort: filters.sort })
    if (query.trim()) params.set('q', query.trim())
    if (filters.status !== 'all') params.set('status', filters.status)
    if (filters.priority !== 'all') params.set('priority', filters.priority)
    if (filters.client !== 'all') params.set('client', filters.client)
    if (filters.manager !== 'all') params.set('manager', filters.manager)

    const isFiltered =
      Boolean(query.trim()) ||
      filters.status !== 'all' ||
      filters.priority !== 'all' ||
      filters.client !== 'all' ||
      filters.manager !== 'all'

    const filteredReq = apiFetch<{ projects: ApiProject[] }>(`/api/projects?${params.toString()}`)
    const allReq = isFiltered ? apiFetch<{ projects: ApiProject[] }>('/api/projects') : filteredReq

    Promise.all([filteredReq, allReq])
      .then(([filteredRes, allRes]) => {
        if (!active) return
        setVisibleProjects(filteredRes.projects)
        setAllProjects(allRes.projects)
        setErrorMsg('')
      })
      .catch((err) => {
        if (!active) return
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load workspace projects.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [query, filters])

  useEffect(() => {
    let active = true
    Promise.all([
      apiFetch<{ clients: ProjectClientOption[] }>('/api/clients?limit=100'),
      apiFetch<{ members: ProjectMemberOption[] }>('/api/team'),
    ])
      .then(([clientsRes, teamRes]) => {
        if (!active) return
        setClients(clientsRes.clients)
        setMembers(teamRes.members)
      })
      .catch(() => null)
    return () => {
      active = false
    }
  }, [])

  async function handleCreate(draft: ProjectDraft) {
    const res = await apiFetch<{ project: ApiProject }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(draft),
    })
    notify(`Created ${res.project.name}`)
    await loadPortfolio(query, filters)
  }

  return (
    <>
      <ProjectsHeader projects={allProjects} canCreate={canCreate} onCreate={() => setCreating(true)} />

      {errorMsg ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errorMsg}
        </div>
      ) : null}

      <ProjectStats projects={allProjects} />

      <ProjectToolbar
        view={view}
        onViewChange={setView}
        query={query}
        onQueryChange={setQuery}
        filters={filters}
        onFiltersChange={setFilters}
        clients={clients}
        members={members}
        resultCount={visibleProjects.length}
        totalCount={allProjects.length}
      />

      {loading ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
          Loading workspace projects…
        </div>
      ) : visibleProjects.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
            <FolderSearch className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h3 className="text-base font-semibold text-foreground">
            {allProjects.length === 0 ? 'No projects in this workspace yet' : 'No projects match'}
          </h3>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
            {allProjects.length === 0
              ? 'Create your first client or internal project to track milestones, budgets and delivery.'
              : 'Try a different search term or clear the filters to see the full portfolio.'}
          </p>
          {allProjects.length > 0 ? (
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
          ) : canCreate ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="mt-1 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              New project
            </button>
          ) : null}
        </div>
      ) : view === 'grid' ? (
        <section aria-label="Projects" className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {visibleProjects.map((p, i) => (
            <ProjectCard key={p.id} project={p} todayIso={todayIso} delay={300 + Math.min(i, 8) * 40} />
          ))}
        </section>
      ) : (
        <ProjectListView projects={visibleProjects} todayIso={todayIso} />
      )}

      <ProjectFormDialog
        open={creating}
        onOpenChange={setCreating}
        clients={clients}
        members={members}
        defaultManagerId={membership?.id}
        todayIso={todayIso}
        onSubmit={handleCreate}
      />

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
