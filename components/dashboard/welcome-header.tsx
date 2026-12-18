import { CalendarDays, Plus, UserPlus } from 'lucide-react'
import Link from 'next/link'
import { currentUser } from '@/lib/dashboard-data'

function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function WelcomeHeader({ now }: { now: Date }) {
  const date = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now)

  return (
    <div className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-2">
        <p className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <CalendarDays className="size-4 text-gold" aria-hidden="true" />
          <time dateTime={now.toISOString().slice(0, 10)}>{date}</time>
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-balance text-foreground md:text-[28px]">
          {greetingFor(now.getHours())}, {currentUser.firstName}
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-pretty text-muted-foreground">
          {'Revenue is up 9.1% this month. 4 items in your Smart Action Center need attention before end of day.'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/clients"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-(--shadow-card) transition-all hover:border-primary/30 hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <UserPlus className="size-4 text-primary" aria-hidden="true" />
          Add client
        </Link>
        <Link
          href="/invoices"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:shadow-(--shadow-lift) focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Plus className="size-4" aria-hidden="true" />
          New invoice
        </Link>
      </div>
    </div>
  )
}
