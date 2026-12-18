'use client'

import { useState } from 'react'
import { fieldLabel, textField } from '@/components/tasks/task-form-dialog'
import { FieldSelect } from '@/components/tasks/task-primitives'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  projectStatusLabels,
  projectStatusOrder,
  type ApiProject,
  type ProjectClientOption,
  type ProjectMemberOption,
  type ProjectStatus,
} from '@/lib/project-types'
import { addDays, priorityLabels, priorityOrder, toISODate, type TaskPriority } from '@/lib/tasks-data'
import { cn } from '@/lib/utils'

export type ProjectDraft = {
  name: string
  clientId: string
  description: string
  managerId: string
  teamIds: string[]
  startDate: string
  deadline: string
  budget: number
  priority: TaskPriority
  status: ProjectStatus
  progress?: number
}

type Errors = Partial<Record<'name' | 'clientId' | 'managerId' | 'startDate' | 'deadline' | 'budget' | 'description' | 'form', string>>

const MAX_BUDGET = 10_000_000

function validate(values: { name: string; managerId: string; startDate: string; deadline: string; budget: string; description: string }) {
  const errors: Errors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Project name is required.'
  else if (name.length < 3) errors.name = 'Use at least 3 characters.'
  if (!values.managerId) errors.managerId = 'Assign a project manager.'
  if (!values.startDate) errors.startDate = 'Choose a start date.'
  if (!values.deadline) errors.deadline = 'Choose a deadline.'
  else if (values.startDate && values.deadline < values.startDate) errors.deadline = 'Deadline must be on or after the start date.'
  const budget = Number(values.budget)
  if (values.budget.trim() === '') errors.budget = 'Enter a budget.'
  else if (!Number.isFinite(budget) || budget < 0) errors.budget = 'Budget cannot be negative.'
  else if (budget > MAX_BUDGET) errors.budget = 'Budget cannot exceed $10,000,000.'
  if (values.description.length > 2000) errors.description = 'Keep the description under 2000 characters.'
  return errors
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs font-medium text-destructive">
      {message}
    </p>
  )
}

function ProjectForm({
  editing,
  clients,
  members,
  defaultManagerId,
  todayIso,
  onSubmit,
  onCancel,
}: {
  editing: ApiProject | null
  clients: ProjectClientOption[]
  members: ProjectMemberOption[]
  defaultManagerId?: string
  todayIso: string
  onSubmit: (d: ProjectDraft) => Promise<void>
  onCancel: () => void
}) {
  const [name, setName] = useState(editing?.name ?? '')
  const [clientId, setClientId] = useState(editing?.clientId ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [managerId, setManagerId] = useState(editing?.managerId || defaultManagerId || members[0]?.id || '')
  const [teamIds, setTeamIds] = useState<string[]>(editing?.teamIds ?? (defaultManagerId ? [defaultManagerId] : []))
  const [startDate, setStartDate] = useState(editing?.startDate || todayIso)
  const [deadline, setDeadline] = useState(editing?.deadline || toISODate(addDays(new Date(), 60)))
  const [budget, setBudget] = useState(editing ? String(editing.budget) : '')
  const [priority, setPriority] = useState<TaskPriority>(editing?.priority ?? 'medium')
  const [status, setStatus] = useState<ProjectStatus>(editing?.status ?? 'planning')
  const [progress, setProgress] = useState(String(editing?.progress ?? 0))
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const values = { name, managerId, startDate, deadline, budget, description }
  const revalidate = (patch: Partial<typeof values>) => {
    if (submitted) setErrors(validate({ ...values, ...patch }))
  }

  const describedBy = (key: keyof Errors) => (errors[key] ? `project-${key}-error` : undefined)

  function toggleTeamMember(id: string) {
    setTeamIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        setSubmitted(true)
        const next = validate(values)
        setErrors(next)
        if (Object.keys(next).length) {
          const first = Object.keys(next)[0]
          document.getElementById(`project-${first}`)?.focus()
          return
        }
        setSubmitting(true)
        try {
          const mergedTeam = Array.from(new Set([managerId, ...teamIds].filter(Boolean)))
          await onSubmit({
            name: name.trim().slice(0, 120),
            clientId,
            description: description.trim(),
            managerId,
            teamIds: mergedTeam,
            startDate,
            deadline,
            budget: Math.round(Number(budget)),
            priority,
            status,
            ...(editing ? { progress: Math.min(100, Math.max(0, Number(progress) || 0)) } : {}),
          })
          onCancel()
        } catch (err) {
          setErrors({ form: err instanceof Error ? err.message : 'Unable to save project.' })
        } finally {
          setSubmitting(false)
        }
      }}
      className="flex flex-col gap-4"
    >
      {errors.form ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
          {errors.form}
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="project-name" className={fieldLabel}>
          Project name
        </label>
        <input
          id="project-name"
          autoFocus
          value={name}
          maxLength={120}
          onChange={(e) => {
            setName(e.target.value)
            revalidate({ name: e.target.value })
          }}
          placeholder="e.g. Solenne loyalty app"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={describedBy('name')}
          className={`${textField} h-10 aria-invalid:border-destructive`}
        />
        <FieldError id="project-name-error" message={errors.name} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-clientId" className={fieldLabel}>
            Client
          </label>
          <FieldSelect
            id="project-clientId"
            value={clientId}
            onChange={(v) => setClientId(v)}
            options={[
              { value: '', label: 'Internal (no client)' },
              ...clients.map((c) => ({ value: c.id, label: c.company || c.name })),
            ]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-managerId" className={fieldLabel}>
            Project manager
          </label>
          <FieldSelect
            id="project-managerId"
            value={managerId}
            onChange={(v) => {
              setManagerId(v)
              revalidate({ managerId: v })
            }}
            className={cn(errors.managerId && 'border-destructive')}
            options={[{ value: '', label: 'Select a manager' }, ...members.map((m) => ({ value: m.id, label: m.name }))]}
          />
          <FieldError id="project-managerId-error" message={errors.managerId} />
        </div>
      </div>

      {members.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Assigned team members</span>
          <div className="grid max-h-28 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-border bg-background p-2.5">
            {members.map((m) => {
              const checked = m.id === managerId || teamIds.includes(m.id)
              return (
                <label key={m.id} className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                  <Checkbox
                    checked={checked}
                    disabled={m.id === managerId}
                    onCheckedChange={() => toggleTeamMember(m.id)}
                  />
                  <span className="truncate">{m.name}</span>
                </label>
              )
            })}
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="project-description" className={fieldLabel}>
            Description
          </label>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{description.length}/2000</span>
        </div>
        <textarea
          id="project-description"
          rows={3}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value)
            revalidate({ description: e.target.value })
          }}
          placeholder="Scope, goals and key deliverables"
          aria-invalid={Boolean(errors.description)}
          aria-describedby={describedBy('description')}
          className={`${textField} resize-none py-2 leading-relaxed aria-invalid:border-destructive`}
        />
        <FieldError id="project-description-error" message={errors.description} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-startDate" className={fieldLabel}>
            Start date
          </label>
          <input
            id="project-startDate"
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value)
              revalidate({ startDate: e.target.value })
            }}
            aria-invalid={Boolean(errors.startDate)}
            aria-describedby={describedBy('startDate')}
            className={`${textField} h-9 aria-invalid:border-destructive`}
          />
          <FieldError id="project-startDate-error" message={errors.startDate} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-deadline" className={fieldLabel}>
            Deadline
          </label>
          <input
            id="project-deadline"
            type="date"
            value={deadline}
            min={startDate || undefined}
            onChange={(e) => {
              setDeadline(e.target.value)
              revalidate({ deadline: e.target.value })
            }}
            aria-invalid={Boolean(errors.deadline)}
            aria-describedby={describedBy('deadline')}
            className={`${textField} h-9 aria-invalid:border-destructive`}
          />
          <FieldError id="project-deadline-error" message={errors.deadline} />
        </div>
        <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
          <label htmlFor="project-budget" className={fieldLabel}>
            Budget (USD)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">$</span>
            <input
              id="project-budget"
              type="number"
              inputMode="numeric"
              min={0}
              step={500}
              value={budget}
              onChange={(e) => {
                setBudget(e.target.value)
                revalidate({ budget: e.target.value })
              }}
              placeholder="75000"
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={describedBy('budget')}
              className={`${textField} h-9 pl-7 tabular-nums aria-invalid:border-destructive`}
            />
          </div>
          <FieldError id="project-budget-error" message={errors.budget} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-priority" className={fieldLabel}>
            Priority
          </label>
          <FieldSelect<TaskPriority>
            id="project-priority"
            value={priority}
            onChange={setPriority}
            options={priorityOrder.map((p) => ({ value: p, label: priorityLabels[p] }))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-status" className={fieldLabel}>
            Status
          </label>
          <FieldSelect<ProjectStatus>
            id="project-status"
            value={status}
            onChange={setStatus}
            options={projectStatusOrder.map((s) => ({ value: s, label: projectStatusLabels[s] }))}
          />
        </div>
        {editing ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="project-progress" className={fieldLabel}>
              Progress (%)
            </label>
            <input
              id="project-progress"
              type="number"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => setProgress(e.target.value)}
              className={`${textField} h-9 tabular-nums`}
            />
          </div>
        ) : null}
      </div>

      <DialogFooter className="-mx-4 -mb-4 mt-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:shadow-(--shadow-lift) disabled:opacity-60"
        >
          {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create project'}
        </button>
      </DialogFooter>
    </form>
  )
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  editing = null,
  clients,
  members,
  defaultManagerId,
  todayIso,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing?: ApiProject | null
  clients: ProjectClientOption[]
  members: ProjectMemberOption[]
  defaultManagerId?: string
  todayIso: string
  onSubmit: (draft: ProjectDraft) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.name}` : 'New project'}</DialogTitle>
          <DialogDescription>
            {editing
              ? 'Update scope, assigned team, timeline, status, and budget.'
              : 'Set up a client engagement with its owner, timeline and budget.'}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <ProjectForm
            key={editing?.id ?? 'new'}
            editing={editing}
            clients={clients}
            members={members}
            defaultManagerId={defaultManagerId}
            todayIso={todayIso}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
