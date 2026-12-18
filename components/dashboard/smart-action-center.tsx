'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowRight, Briefcase, Check, CircleDollarSign, Handshake, Users, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { smartActions, type SmartAction } from '@/lib/dashboard-data'

const categoryIcon = {
  finance: CircleDollarSign,
  project: Briefcase,
  team: Users,
  client: Handshake,
}

const priorityStyle: Record<SmartAction['priority'], { label: string; className: string }> = {
  critical: { label: 'Critical', className: 'bg-destructive/10 text-destructive' },
  high: { label: 'High', className: 'bg-gold-soft text-gold-foreground' },
  normal: { label: 'Normal', className: 'bg-secondary text-primary' },
}

export function SmartActionCenter({ className }: { className?: string }) {
  const [done, setDone] = useState<string[]>([])
  const remaining = smartActions.length - done.length

  return (
    <section
      id="smart-actions"
      aria-labelledby="smart-actions-heading"
      className={cn(
        'reveal relative flex flex-col overflow-hidden rounded-2xl border border-gold/40 bg-card shadow-(--shadow-card)',
        className,
      )}
      style={{ animationDelay: '320ms' }}
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gold" />
      <header className="flex items-start justify-between gap-4 px-5 pt-6 pb-4">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-gold-soft text-gold-foreground">
            <Zap className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-0.5">
            <h2 id="smart-actions-heading" className="text-[15px] font-semibold tracking-tight text-foreground">
              Smart Action Center
            </h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {remaining > 0 ? `${remaining} actions need you today` : 'All clear — nicely done'}
            </p>
          </div>
        </div>
        <Link href="/actions" className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-secondary">
          View all
        </Link>
      </header>

      <ul className="flex flex-1 flex-col gap-2 px-3 pb-3">
        {smartActions.map((action) => {
          const Icon = categoryIcon[action.category]
          const isDone = done.includes(action.id)
          const priority = priorityStyle[action.priority]
          return (
            <li
              key={action.id}
              className={cn(
                'group flex gap-3 rounded-xl p-3 transition-all duration-300',
                isDone ? 'opacity-50' : 'hover:bg-muted',
              )}
            >
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
                <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className={cn('text-sm leading-snug font-semibold text-foreground', isDone && 'line-through')}>
                    {action.title}
                  </p>
                  <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold', priority.className)}>
                    {priority.label}
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-muted-foreground">{action.detail}</p>
                <div className="flex items-center gap-3 pt-0.5">
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                      <Check className="size-3.5" aria-hidden="true" /> Resolved
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDone((d) => [...d, action.id])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition-all hover:gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                      {action.cta}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
