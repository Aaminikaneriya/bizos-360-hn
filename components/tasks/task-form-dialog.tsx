'use client'

import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  priorityLabels,
  priorityOrder,
  statusLabels,
  statusOrder,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '@/lib/tasks-data'
import { FieldSelect } from './task-primitives'

export type TaskDraft = Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'assigneeId' | 'project' | 'dueDate' | 'tags'>

export const fieldLabel = 'text-xs font-semibold text-foreground'
export const textField =
  'w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

function blankDraft(todayIso: string, defaultAssigneeId: string, projects: string[], preset: Partial<TaskDraft>): TaskDraft {
  return {
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    assigneeId: defaultAssigneeId,
    project: projects[0] || 'Internal',
    dueDate: todayIso,
    tags: [],
    ...preset,
  }
}

function TaskForm({
  initial,
  members,
  projects,
  onSubmit,
  onCancel,
}: {
  initial: TaskDraft
  members: { id: string; name: string }[]
  projects: string[]
  onSubmit: (draft: TaskDraft) => Promise<void> | void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [tagsText, setTagsText] = useState(initial.tags.join(', '))
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const set = <K extends keyof TaskDraft>(key: K, value: TaskDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const title = draft.title.trim()
        if (!title) {
          setError('Give the task a title.')
          return
        }
        setSubmitting(true)
        setError('')
        try {
          await onSubmit({
            ...draft,
            title: title.slice(0, 140),
            description: draft.description.trim(),
            tags: tagsText
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 6),
          })
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to save task.')
        } finally {
          setSubmitting(false)
        }
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="new-task-title" className={fieldLabel}>
          Title
        </label>
        <input
          id="new-task-title"
          autoFocus
          value={draft.title}
          maxLength={140}
          onChange={(e) => {
            set('title', e.target.value)
            if (error) setError('')
          }}
          placeholder="e.g. Prepare kickoff deck for Solenne"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'new-task-title-error' : undefined}
          className={`${textField} h-10 aria-invalid:border-destructive`}
        />
        {error ? (
          <p id="new-task-title-error" className="text-xs font-medium text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="new-task-description" className={fieldLabel}>
          Description
        </label>
        <textarea
          id="new-task-description"
          rows={3}
          value={draft.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="Add context, links or acceptance criteria"
          className={`${textField} resize-none py-2 leading-relaxed`}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-task-status" className={fieldLabel}>
            Status
          </label>
          <FieldSelect<TaskStatus>
            id="new-task-status"
            value={draft.status}
            onChange={(v) => set('status', v)}
            options={statusOrder.map((s) => ({ value: s, label: statusLabels[s] }))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-task-priority" className={fieldLabel}>
            Priority
          </label>
          <FieldSelect<TaskPriority>
            id="new-task-priority"
            value={draft.priority}
            onChange={(v) => set('priority', v)}
            options={priorityOrder.map((p) => ({ value: p, label: priorityLabels[p] }))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-task-assignee" className={fieldLabel}>
            Assignee
          </label>
          <FieldSelect
            id="new-task-assignee"
            value={draft.assigneeId}
            onChange={(v) => set('assigneeId', v)}
            options={members.map((m) => ({ value: m.id, label: m.name }))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-task-due" className={fieldLabel}>
            Due date
          </label>
          <input
            id="new-task-due"
            type="date"
            required
            value={draft.dueDate}
            onChange={(e) => e.target.value && set('dueDate', e.target.value)}
            className={`${textField} h-9`}
          />
        </div>
        <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
          <label htmlFor="new-task-project" className={fieldLabel}>
            Project
          </label>
          <FieldSelect
            id="new-task-project"
            value={draft.project}
            onChange={(v) => set('project', v)}
            options={projects.map((p) => ({ value: p, label: p }))}
          />
        </div>
        <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
          <label htmlFor="new-task-tags" className={fieldLabel}>
            Tags
          </label>
          <input
            id="new-task-tags"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="Design, Client"
            className={`${textField} h-9`}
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
          disabled={submitting}
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:shadow-(--shadow-lift) disabled:opacity-50"
        >
          {submitting ? 'Creating…' : 'Create task'}
        </button>
      </DialogFooter>
    </form>
  )
}

export function TaskFormDialog({
  open,
  onOpenChange,
  preset,
  todayIso,
  members,
  projects,
  defaultAssigneeId,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  preset: Partial<TaskDraft>
  todayIso: string
  members: { id: string; name: string }[]
  projects: string[]
  defaultAssigneeId: string
  onSubmit: (draft: TaskDraft) => Promise<void> | void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New task</DialogTitle>
          <DialogDescription>Add a task to your team&apos;s workspace.</DialogDescription>
        </DialogHeader>
        {open ? (
          <TaskForm
            initial={blankDraft(todayIso, defaultAssigneeId, projects, preset)}
            members={members}
            projects={projects}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (draft) => {
              await onSubmit(draft)
              onOpenChange(false)
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
