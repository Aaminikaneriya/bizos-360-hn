'use client'

import { CalendarClock, Check } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import {
  formatDue,
  isOverdue,
  priorityLabels,
  statusLabels,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '@/lib/tasks-data'

export const priorityStyles: Record<TaskPriority, { badge: string; bar: string; dot: string }> = {
  urgent: { badge: 'bg-destructive/10 text-destructive', bar: 'bg-destructive', dot: 'bg-destructive' },
  high: { badge: 'bg-gold-soft text-gold-foreground', bar: 'bg-gold', dot: 'bg-gold' },
  medium: { badge: 'bg-secondary text-primary', bar: 'bg-primary', dot: 'bg-primary' },
  low: { badge: 'bg-muted text-muted-foreground', bar: 'bg-muted-foreground/50', dot: 'bg-muted-foreground/60' },
}

const priorityLevel: Record<TaskPriority, number> = { urgent: 4, high: 3, medium: 2, low: 1 }

export function PriorityBadge({ priority, className }: { priority: TaskPriority; className?: string }) {
  const style = priorityStyles[priority]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        style.badge,
        className,
      )}
    >
      <span aria-hidden="true" className="flex h-2.5 items-end gap-px">
        {[1, 2, 3, 4].map((lvl) => (
          <span
            key={lvl}
            className={cn('w-[3px] rounded-[1px]', lvl <= priorityLevel[priority] ? 'bg-current' : 'bg-current/20')}
            style={{ height: `${lvl * 25}%` }}
          />
        ))}
      </span>
      {priorityLabels[priority]}
    </span>
  )
}

export function StatusIcon({ status, className }: { status: TaskStatus; className?: string }) {
  if (status === 'done') {
    return (
      <span
        aria-hidden="true"
        className={cn('flex size-3.5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground', className)}
      >
        <Check className="size-2.5" strokeWidth={3} />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative size-3.5 shrink-0 overflow-hidden rounded-full border-[1.5px]',
        status === 'todo' && 'border-muted-foreground/50 border-dashed',
        status === 'in_progress' && 'border-primary',
        status === 'review' && 'border-gold',
        className,
      )}
    >
      {status === 'in_progress' ? <span className="absolute inset-y-0 left-0 w-1/2 bg-primary" /> : null}
      {status === 'review' ? <span className="absolute inset-x-0 bottom-0 h-3/4 bg-gold" /> : null}
    </span>
  )
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-foreground">
      <StatusIcon status={status} />
      {statusLabels[status]}
    </span>
  )
}

export function MemberAvatar({
  name,
  initials,
  isMe = false,
  size = 'md',
  className,
}: {
  memberId?: string
  name?: string
  initials?: string
  isMe?: boolean
  size?: 'sm' | 'md'
  className?: string
}) {
  const displayName = name || 'Team Member'
  const computedInitials =
    initials ||
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') ||
    'TM'
  return (
    <span
      title={displayName}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold',
        size === 'sm' ? 'size-6 text-[9px]' : 'size-7 text-[10px]',
        isMe ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground ring-1 ring-border',
        className,
      )}
    >
      {computedInitials}
      <span className="sr-only">{displayName}</span>
    </span>
  )
}

export function DueLabel({ task, todayIso, className }: { task: Task; todayIso: string; className?: string }) {
  const overdue = isOverdue(task, todayIso)
  const dueToday = task.status !== 'done' && task.dueDate === todayIso
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-mono text-[11px] whitespace-nowrap tabular-nums',
        overdue ? 'font-semibold text-destructive' : dueToday ? 'font-semibold text-gold-foreground' : 'text-muted-foreground',
        className,
      )}
    >
      <CalendarClock className="size-3.5" aria-hidden="true" />
      {formatDue(task.dueDate, todayIso)}
      {overdue ? <span className="sr-only">(overdue)</span> : null}
    </span>
  )
}

export function TagPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
      {children}
    </span>
  )
}

type Option<T extends string> = { value: T; label: string }

export function FieldSelect<T extends string>({
  id,
  value,
  onChange,
  options,
  className,
  ariaLabel,
}: {
  id?: string
  value: T
  onChange: (value: T) => void
  options: Option<T>[]
  className?: string
  ariaLabel?: string
}) {
  return (
    <Select items={options} value={value} onValueChange={(v) => v && onChange(v as T)}>
      <SelectTrigger id={id} aria-label={ariaLabel} className={cn('h-9 w-full bg-card', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
