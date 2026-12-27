'use client'

import { CircleCheckBig, Plus, RotateCcw, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import {
  isOverdue,
  priorityLabels,
  priorityOrder,
  statusLabels,
  statusOrder,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '@/lib/tasks-data'
import { fieldLabel, textField } from './task-form-dialog'
import { FieldSelect, MemberAvatar, PriorityBadge, StatusBadge, TagPill } from './task-primitives'

export type TaskDetailUpdatePatch = Partial<Task> & { addComment?: string }

function DetailBody({
  task,
  todayIso,
  members,
  projects,
  currentMemberId,
  canDelete,
  onUpdate,
  onDelete,
  onClose,
}: {
  task: Task
  todayIso: string
  members: { id: string; name: string; initials?: string }[]
  projects: string[]
  currentMemberId: string
  canDelete: boolean
  onUpdate: (id: string, patch: TaskDetailUpdatePatch) => Promise<void> | void
  onDelete: (id: string) => Promise<void> | void
  onClose: () => void
}) {
  const [titleDraft, setTitleDraft] = useState(task.title)
  const [descDraft, setDescDraft] = useState(task.description)
  const [newSubtask, setNewSubtask] = useState('')
  const [comment, setComment] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const update = (patch: TaskDetailUpdatePatch) => onUpdate(task.id, patch)
  const doneSubtasks = task.subtasks.filter((s) => s.done).length
  const overdue = isOverdue(task, todayIso)

  function addSubtask() {
    const title = newSubtask.trim()
    if (!title) return
    void update({ subtasks: [...task.subtasks, { id: `${task.id}-s${Date.now()}`, title: title.slice(0, 120), done: false }] })
    setNewSubtask('')
  }

  async function addComment() {
    const body = comment.trim()
    if (!body || commentSubmitting) return
    setCommentSubmitting(true)
    try {
      await update({ addComment: body.slice(0, 1000) })
      setComment('')
    } finally {
      setCommentSubmitting(false)
    }
  }

  return (
    <>
      <header className="flex flex-col gap-3 border-b border-border px-5 pt-5 pb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">{task.key}</span>
            <span aria-hidden="true" className="text-border">
              /
            </span>
            <span className="truncate text-xs font-medium text-muted-foreground">{task.project}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">Close task details</span>
          </button>
        </div>
        <SheetTitle className="sr-only">{task.title}</SheetTitle>
        <label htmlFor="detail-title" className="sr-only">
          Task title
        </label>
        <textarea
          id="detail-title"
          rows={2}
          value={titleDraft}
          maxLength={140}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={() => {
            const clean = titleDraft.trim() || 'Untitled task'
            setTitleDraft(clean)
            if (clean !== task.title) void update({ title: clean })
          }}
          className="-mx-2 resize-none rounded-lg border border-transparent px-2 py-1 text-xl leading-snug font-semibold tracking-tight text-foreground transition-colors hover:border-border focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none"
        />
        <SheetDescription className="flex flex-wrap items-center gap-2">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {overdue ? (
            <span className="rounded-md bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">Overdue</span>
          ) : null}
          {task.tags.map((t) => (
            <TagPill key={t}>{t}</TagPill>
          ))}
        </SheetDescription>
      </header>

      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
        <section aria-label="Task properties" className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="detail-status" className={fieldLabel}>
              Status
            </label>
            <FieldSelect<TaskStatus>
              id="detail-status"
              value={task.status}
              onChange={(v) => update({ status: v })}
              options={statusOrder.map((s) => ({ value: s, label: statusLabels[s] }))}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="detail-priority" className={fieldLabel}>
              Priority
            </label>
            <FieldSelect<TaskPriority>
              id="detail-priority"
              value={task.priority}
              onChange={(v) => update({ priority: v })}
              options={priorityOrder.map((p) => ({ value: p, label: priorityLabels[p] }))}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="detail-assignee" className={fieldLabel}>
              Assignee
            </label>
            <FieldSelect
              id="detail-assignee"
              value={task.assigneeId}
              onChange={(v) => update({ assigneeId: v })}
              options={members.map((m) => ({ value: m.id, label: m.name }))}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="detail-due" className={fieldLabel}>
              Due date
            </label>
            <input
              id="detail-due"
              type="date"
              value={task.dueDate}
              onChange={(e) => e.target.value && update({ dueDate: e.target.value })}
              className={cn(textField, 'h-9', overdue && 'border-destructive/40 text-destructive')}
            />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5">
            <label htmlFor="detail-project" className={fieldLabel}>
              Project
            </label>
            <FieldSelect
              id="detail-project"
              value={task.project}
              onChange={(v) => update({ project: v })}
              options={(projects.includes(task.project) ? projects : [task.project, ...projects]).map((p) => ({
                value: p,
                label: p,
              }))}
            />
          </div>
        </section>

        <section className="flex flex-col gap-1.5">
          <label htmlFor="detail-description" className={fieldLabel}>
            Description
          </label>
          <textarea
            id="detail-description"
            rows={4}
            value={descDraft}
            onChange={(e) => setDescDraft(e.target.value)}
            onBlur={() => {
              if (descDraft !== task.description) void update({ description: descDraft })
            }}
            placeholder="Add more detail…"
            className={cn(textField, 'resize-none py-2 leading-relaxed')}
          />
        </section>

        <section aria-labelledby="subtasks-heading" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h3 id="subtasks-heading" className={fieldLabel}>
              Subtasks
            </h3>
            {task.subtasks.length ? (
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {doneSubtasks}/{task.subtasks.length} complete
              </span>
            ) : null}
          </div>
          {task.subtasks.length ? (
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${(doneSubtasks / task.subtasks.length) * 100}%` }}
              />
            </div>
          ) : null}
          <ul className="flex flex-col gap-0.5">
            {task.subtasks.map((s) => (
              <li key={s.id} className="group flex items-center gap-2.5 rounded-md px-1.5 py-1.5 hover:bg-muted/60">
                <Checkbox
                  id={s.id}
                  checked={s.done}
                  onCheckedChange={() =>
                    update({ subtasks: task.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })
                  }
                />
                <label
                  htmlFor={s.id}
                  className={cn('flex-1 cursor-pointer text-sm text-foreground', s.done && 'text-muted-foreground line-through')}
                >
                  {s.title}
                </label>
                <button
                  type="button"
                  onClick={() => update({ subtasks: task.subtasks.filter((x) => x.id !== s.id) })}
                  className="flex size-6 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">Remove subtask {s.title}</span>
                </button>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              addSubtask()
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="new-subtask" className="sr-only">
              New subtask
            </label>
            <input
              id="new-subtask"
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              placeholder="Add a subtask"
              className={cn(textField, 'h-9')}
            />
            <button
              type="submit"
              disabled={!newSubtask.trim()}
              className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-secondary hover:text-primary disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span className="sr-only">Add subtask</span>
            </button>
          </form>
        </section>

        <section aria-labelledby="activity-heading" className="flex flex-col gap-3">
          <h3 id="activity-heading" className={fieldLabel}>
            Activity
          </h3>
          {task.comments.length ? (
            <ul className="flex flex-col gap-3">
              {task.comments.map((c) => {
                const author = members.find((m) => m.id === c.authorId)
                const authorName = c.authorName || author?.name || 'Team Member'
                return (
                  <li key={c.id} className="flex gap-2.5">
                    <MemberAvatar
                      memberId={c.authorId}
                      name={authorName}
                      initials={c.authorInitials || author?.initials}
                      isMe={Boolean(currentMemberId && c.authorId === currentMemberId)}
                      size="sm"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-xl bg-background px-3 py-2 ring-1 ring-border">
                      <p className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">{authorName}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">{c.time}</span>
                      </p>
                      <p className="text-sm leading-relaxed text-pretty text-foreground">{c.body}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No comments yet.</p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void addComment()
            }}
            className="flex flex-col gap-2"
          >
            <label htmlFor="new-comment" className="sr-only">
              Write a comment
            </label>
            <textarea
              id="new-comment"
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                  e.preventDefault()
                  void addComment()
                }
              }}
              placeholder="Write a comment…"
              className={cn(textField, 'resize-none py-2 leading-relaxed')}
            />
            <button
              type="submit"
              disabled={!comment.trim() || commentSubmitting}
              className="inline-flex h-8 items-center self-end rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
            >
              {commentSubmitting ? 'Posting…' : 'Comment'}
            </button>
          </form>
        </section>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-border bg-background/60 px-5 py-3">
        {!canDelete ? (
          <span className="text-xs text-muted-foreground">Only managers &amp; admins can delete tasks</span>
        ) : confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-foreground">Delete this task?</span>
            <button
              type="button"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true)
                try {
                  await onDelete(task.id)
                } finally {
                  setDeleting(false)
                }
              }}
              className="h-8 rounded-lg bg-destructive px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="h-8 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Delete
          </button>
        )}
        {task.status === 'done' ? (
          <button
            type="button"
            onClick={() => update({ status: 'todo' })}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Reopen
          </button>
        ) : (
          <button
            type="button"
            onClick={() => update({ status: 'done' })}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:shadow-(--shadow-lift)"
          >
            <CircleCheckBig className="size-4" aria-hidden="true" />
            Mark complete
          </button>
        )}
      </footer>
    </>
  )
}

export function TaskDetailSheet({
  task,
  todayIso,
  members,
  projects,
  currentMemberId,
  canDelete,
  onClose,
  onUpdate,
  onDelete,
}: {
  task: Task | null
  todayIso: string
  members: { id: string; name: string; initials?: string }[]
  projects: string[]
  currentMemberId: string
  canDelete: boolean
  onClose: () => void
  onUpdate: (id: string, patch: TaskDetailUpdatePatch) => Promise<void> | void
  onDelete: (id: string) => Promise<void> | void
}) {
  return (
    <Sheet open={task !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" showCloseButton={false} className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        {task ? (
          <DetailBody
            key={task.id}
            task={task}
            todayIso={todayIso}
            members={members}
            projects={projects}
            currentMemberId={currentMemberId}
            canDelete={canDelete}
            onUpdate={onUpdate}
            onDelete={onDelete}
            onClose={onClose}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
