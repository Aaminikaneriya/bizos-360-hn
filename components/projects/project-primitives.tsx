import {
  projectStatusLabels,
  type ProjectStatus,
  type TeamMemberSummary,
} from '@/lib/project-types'
import { cn } from '@/lib/utils'

const statusStyles: Record<ProjectStatus, { badge: string; dot: string }> = {
  planning: { badge: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground/60' },
  active: { badge: 'bg-secondary text-primary', dot: 'bg-primary' },
  on_hold: { badge: 'bg-gold-soft text-gold-foreground', dot: 'bg-gold' },
  completed: { badge: 'bg-primary text-primary-foreground', dot: 'bg-primary-foreground' },
}

export function ProjectStatusBadge({ status, className }: { status: ProjectStatus; className?: string }) {
  const style = statusStyles[status] ?? statusStyles.planning
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        style.badge,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', style.dot)} />
      {projectStatusLabels[status]}
    </span>
  )
}

export function ProgressBar({
  value,
  status,
  label,
  className,
}: {
  value: number
  status: ProjectStatus
  label: string
  className?: string
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-700 ease-out',
          status === 'on_hold' ? 'bg-gold' : status === 'planning' ? 'bg-muted-foreground/50' : 'bg-primary',
        )}
        style={{ width: `${value}%` }}
      />
    </div>
  )
}

export function ProjectMemberAvatar({
  name,
  initials,
  size = 'md',
  className,
}: {
  name: string
  initials: string
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <span
      title={name}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-foreground ring-1 ring-border',
        size === 'sm' ? 'size-6 text-[9px]' : 'size-7 text-[10px]',
        className,
      )}
    >
      {initials || 'TM'}
    </span>
  )
}

export function AvatarStack({ members, max = 4 }: { members: TeamMemberSummary[]; max?: number }) {
  const shown = members.slice(0, max)
  const rest = members.length - shown.length
  return (
    <div className="flex items-center -space-x-1.5">
      {shown.map((m) => (
        <ProjectMemberAvatar key={m.id} name={m.name} initials={m.initials} size="sm" className="ring-2 ring-card" />
      ))}
      {rest > 0 ? (
        <span className="flex size-6 items-center justify-center rounded-full bg-secondary font-mono text-[9px] font-semibold text-primary ring-2 ring-card">
          +{rest}
        </span>
      ) : null}
    </div>
  )
}

export function MetaItem({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5', className)}>
      <dt className="font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">{label}</dt>
      <dd className="truncate text-[13px] font-semibold text-foreground tabular-nums">{children}</dd>
    </div>
  )
}
