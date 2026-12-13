import Link from 'next/link'
import { cn } from '@/lib/utils'

type PanelProps = {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClassName?: string
  delay?: number
  id?: string
}

export function Panel({ title, description, action, children, className, bodyClassName, delay = 0, id }: PanelProps) {
  const headingId = id ? `${id}-heading` : undefined
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn(
        'reveal flex flex-col rounded-2xl border border-border bg-card shadow-(--shadow-card)',
        className,
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={headingId} className="text-[15px] font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          {description ? <p className="text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className={cn('flex-1 px-5 pb-5', bodyClassName)}>{children}</div>
    </section>
  )
}

export function PanelLink({ children, href = '/overview' }: { children: React.ReactNode; href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-md px-2 py-1 text-sm font-medium text-primary transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {children}
    </Link>
  )
}
