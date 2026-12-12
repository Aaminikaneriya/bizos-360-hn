'use client'

import { useState } from 'react'
import { fieldLabel, textField } from '@/components/tasks/task-form-dialog'
import { FieldSelect } from '@/components/tasks/task-primitives'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { addDays, members, priorityLabels, priorityOrder, toISODate, type TaskPriority } from '@/lib/tasks-data'
import { clients, projectStatusLabels, projectStatusOrder, type ProjectStatus } from '@/lib/projects-data'

export type ProjectDraft = {
  name: string
  clientId: string
  description: string
  managerId: string
  startDate: string
  deadline: string
  budget: number
  priority: TaskPriority
  status: ProjectStatus
}

type Errors = Partial<Record<'name' | 'clientId' | 'managerId' | 'startDate' | 'deadline' | 'budget' | 'description', string>>

const MAX_BUDGET = 10_000_000

function validate(values: { name: string; clientId: string; managerId: string; startDate: string; deadline: string; budget: string; description: string }) {
  const errors: Errors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Project name is required.'
  else if (name.length < 3) errors.name = 'Use at least 3 characters.'
  if (!values.clientId) errors.clientId = 'Select a client.'
  if (!values.managerId) errors.managerId = 'Assign a project manager.'
  if (!values.startDate) errors.startDate = 'Choose a start date.'
  if (!values.deadline) errors.deadline = 'Choose a deadline.'
  else if (values.startDate && values.deadline <= values.startDate) errors.deadline = 'Deadline must be after the start date.'
  const budget = Number(values.budget)
  if (!values.budget.trim()) errors.budget = 'Enter a budget.'
  else if (!Number.isFinite(budget) || budget <= 0) errors.budget = 'Budget must be a positive amount.'
  else if (budget > MAX_BUDGET) errors.budget = 'Budget cannot exceed $10,000,000.'
  if (values.description.length > 500) errors.description = 'Keep the description under 500 characters.'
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

function ProjectForm({ todayIso, onSubmit, onCancel }: { todayIso: string; onSubmit: (d: ProjectDraft) => void; onCancel: () => void }) {
  const [name, setName] = useState('')
  const [clientId, setClientId] = useState('')
  const [description, setDescription] = useState('')
  const [managerId, setManagerId] = useState('')
  const [startDate, setStartDate] = useState(todayIso)
  const [deadline, setDeadline] = useState(() => toISODate(addDays(new Date(), 60)))
  const [budget, setBudget] = useState('')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [status, setStatus] = useState<ProjectStatus>('planning')
  const [errors, setErrors] = useState<Errors>({})
  const [submitted, setSubmitted] = useState(false)

  const values = { name, clientId, managerId, startDate, deadline, budget, description }
  const revalidate = (patch: Partial<typeof values>) => {
    if (submitted) setErrors(validate({ ...values, ...patch }))
  }

  const describedBy = (key: keyof Errors) => (errors[key] ? `project-${key}-error` : undefined)

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        setSubmitted(true)
        const next = validate(values)
        setErrors(next)
        if (Object.keys(next).length) {
          const first = Object.keys(next)[0]
          document.getElementById(`project-${first}`)?.focus()
          return
        }
        onSubmit({
          name: name.trim().slice(0, 80),
          clientId,
          description: description.trim(),
          managerId,
          startDate,
          deadline,
          budget: Math.round(Number(budget)),
          priority,
          status,
        })
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="project-name" className={fieldLabel}>
          Project name
        </label>
        <input
          id="project-name"
          autoFocus
          value={name}
          maxLength={80}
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
            onChange={(v) => {
              setClientId(v)
              revalidate({ clientId: v })
            }}
            className={cn(errors.clientId && 'border-destructive')}
            options={[{ value: '', label: 'Select a client' }, ...clients.map((c) => ({ value: c.id, label: c.name }))]}
          />
          <FieldError id="project-clientId-error" message={errors.clientId} />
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

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="project-description" className={fieldLabel}>
            Description
          </label>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{description.length}/500</span>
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
              min={1}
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
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:shadow-(--shadow-lift)"
        >
          Create project
        </button>
      </DialogFooter>
    </form>
  )
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  todayIso,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  todayIso: string
  onSubmit: (draft: ProjectDraft) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>Set up a client engagement with its owner, timeline and budget.</DialogDescription>
        </DialogHeader>
        {open ? (
          <ProjectForm
            todayIso={todayIso}
            onCancel={() => onOpenChange(false)}
            onSubmit={(draft) => {
              onSubmit(draft)
              onOpenChange(false)
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
