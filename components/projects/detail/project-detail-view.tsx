'use client'

import { AlertTriangle, FolderX } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { apiFetch } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import type {
  ProjectClientOption,
  ProjectDetailPayload,
  ProjectMemberOption,
} from '@/lib/project-types'
import { toISODate } from '@/lib/tasks-data'
import { ProjectFormDialog, type ProjectDraft } from '../project-form-dialog'
import { LinkedTasksPanel } from './linked-tasks-panel'
import { ProjectHero } from './project-hero'
import { ActivityPanel, BudgetPanel, ClientPanel, MilestonesPanel, TeamPanel } from './project-panels'

export function ProjectDetailView({ id }: { id: string }) {
  const router = useRouter()
  const { membership } = useSession()
  const [data, setData] = useState<ProjectDetailPayload | null>(null)
  const [clients, setClients] = useState<ProjectClientOption[]>([])
  const [members, setMembers] = useState<ProjectMemberOption[]>([])
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [todayIso] = useState(() => toISODate(new Date()))
  const { message, notify, dismiss } = useToast()

  const canEdit = Boolean(membership && ['Owner', 'Admin', 'Manager'].includes(membership.role))
  const canDelete = Boolean(membership && ['Owner', 'Admin'].includes(membership.role))

  const loadDetail = useCallback(async () => {
    try {
      const payload = await apiFetch<ProjectDetailPayload>(`/api/projects/${id}`)
      setData(payload)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    let active = true
    apiFetch<ProjectDetailPayload>(`/api/projects/${id}`)
      .then((payload) => {
        if (active) setData(payload)
      })
      .catch(() => {
        if (active) setData(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (!canEdit) return
    Promise.all([
      apiFetch<{ clients: ProjectClientOption[] }>('/api/clients?limit=100'),
      apiFetch<{ members: ProjectMemberOption[] }>('/api/team'),
    ])
      .then(([c, m]) => {
        setClients(c.clients)
        setMembers(m.members)
      })
      .catch(() => null)
  }, [canEdit])

  async function handleUpdateProject(draft: ProjectDraft) {
    if (!data) return
    await apiFetch(`/api/projects/${data.project.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...draft,
        clientId: draft.clientId || null,
      }),
    })
    notify('Project updated')
    await loadDetail()
  }

  async function handleToggleMilestone(milestoneId: string) {
    if (!data || !canEdit) return
    await apiFetch(`/api/projects/${data.project.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ toggleMilestoneId: milestoneId }),
    })
    notify('Milestone updated')
    await loadDetail()
  }

  async function handleAddMilestone(title: string, date: string) {
    if (!data || !canEdit) return
    await apiFetch(`/api/projects/${data.project.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ addMilestone: { title, date } }),
    })
    notify('Milestone added')
    await loadDetail()
  }

  async function confirmDeleteProject() {
    if (!data) return
    setDeleting(true)
    try {
      await apiFetch(`/api/projects/${data.project.id}`, { method: 'DELETE' })
      router.push('/projects')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete project')
      setDeleting(false)
      setDeleteOpen(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-20 text-center text-sm text-muted-foreground">
        Loading project workspace…
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-20 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
          <FolderX className="size-6" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h2 className="text-lg font-semibold text-foreground">Project not found</h2>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          This project may have been removed or belongs to a different workspace.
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

  const { project, client, team, linkedTasks, activity } = data

  return (
    <>
      <ProjectHero
        project={project}
        todayIso={todayIso}
        canEdit={canEdit}
        canDelete={canDelete}
        onEdit={() => setEditOpen(true)}
        onDelete={() => setDeleteOpen(true)}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <MilestonesPanel
            project={project}
            canEdit={canEdit}
            onToggleMilestone={handleToggleMilestone}
            onAddMilestone={handleAddMilestone}
          />
          <LinkedTasksPanel tasks={linkedTasks} todayIso={todayIso} />
          <ActivityPanel activity={activity} />
        </div>
        <div className="flex flex-col gap-6">
          <ClientPanel project={project} client={client} />
          <BudgetPanel project={project} />
          <TeamPanel project={project} team={team} />
        </div>
      </div>

      <ProjectFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        editing={project}
        clients={clients}
        members={members}
        defaultManagerId={project.managerId}
        todayIso={todayIso}
        onSubmit={handleUpdateProject}
      />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="flex flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-md">
          <DialogHeader className="flex-row items-start gap-3.5 border-b border-border px-6 pt-6 pb-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <DialogTitle className="text-base font-semibold">Delete {project.name}?</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                This permanently removes {project.code} from your workspace. Linked tasks will be preserved as unassigned.
              </DialogDescription>
            </div>
          </DialogHeader>
          <DialogFooter className="rounded-b-2xl bg-muted/40 px-6 py-4">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={confirmDeleteProject}
              className="inline-flex h-9 items-center rounded-lg bg-destructive px-4 text-sm font-semibold text-white hover:bg-destructive/90 disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Delete Project'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
