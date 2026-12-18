import { cn } from '@/lib/utils'
import { initials, type ClientStatus } from '@/lib/crm-types'

const statusStyles: Record<ClientStatus, { badge: string; dot: string }> = {
  New: { badge: 'bg-gold-soft text-gold-foreground', dot: 'bg-gold' },
  Contacted: { badge: 'bg-muted text-foreground', dot: 'bg-muted-foreground' },
  Interested: { badge: 'bg-secondary text-primary', dot: 'bg-primary/60' },
  Converted: { badge: 'bg-primary text-primary-foreground', dot: 'bg-primary-foreground' },
  Active: { badge: 'bg-secondary text-primary ring-1 ring-primary/15', dot: 'bg-primary' },
  Lost: { badge: 'bg-destructive/10 text-destructive', dot: 'bg-destructive' },
}

export function StatusBadge({ status, className }: { status: ClientStatus; className?: string }) {
  const style = statusStyles[status] ?? statusStyles.New
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        style.badge,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', style.dot)} />
      {status}
    </span>
  )
}

export function StatusDot({ status }: { status: ClientStatus }) {
  const style = statusStyles[status] ?? statusStyles.New
  return <span aria-hidden="true" className={cn('size-2 rounded-full', style.dot)} />
}

export function ClientAvatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-secondary font-semibold text-primary ring-1 ring-primary/10',
        size === 'sm' && 'size-7 text-[10px]',
        size === 'md' && 'size-9 text-xs',
        size === 'lg' && 'size-14 text-base',
      )}
    >
      {initials(name)}
    </span>
  )
}
