'use client'

import {
  ArrowRight,
  BellRing,
  Briefcase,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Handshake,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { usePersistentState } from '@/lib/use-persistent-state'
import {
  actionCategoryLabels,
  initialActions,
  type ActionCategory,
  type ActionItem,
  type ActionPriority,
  type ActionState,
} from '@/lib/actions-data'
import { getMember } from '@/lib/tasks-data'
import { cn } from '@/lib/utils'

const categoryIcons: Record<ActionCategory, typeof CircleDollarSign> = {
  finance: CircleDollarSign,
  project: Briefcase,
  team: Users,
  client: Handshake,
}

const priorityStyles: Record<ActionPriority, { label: string; className: string }> = {
  critical: { label: 'Critical', className: 'bg-destructive/10 text-destructive' },
  high: { label: 'High', className: 'bg-gold-soft text-gold-foreground' },
  normal: { label: 'Normal', className: 'bg-secondary text-primary' },
}

export function ActionsWorkspace() {
  const [items, setItems] = usePersistentState<ActionItem[]>('bizos_actions_v1', initialActions)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | ActionCategory>('all')
  const [stateFilter, setStateFilter] = useState<ActionState>('open')
  const { message, notify, dismiss } = useToast()

  const summary = useMemo(() => {
    const open = items.filter((i) => i.state === 'open')
    const critical = open.filter((i) => i.priority === 'critical')
    const snoozed = items.filter((i) => i.state === 'snoozed')
    const resolved = items.filter((i) => i.state === 'resolved')
    return { open: open.length, critical: critical.length, snoozed: snoozed.length, resolved: resolved.length }
  }, [items])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const priorityRank: Record<ActionPriority, number> = { critical: 0, high: 1, normal: 2 }
    return items
      .filter((i) => {
        if (i.state !== stateFilter) return false
        if (category !== 'all' && i.category !== category) return false
        if (!q) return true
        return `${i.title} ${i.detail} ${i.impact ?? ''}`.toLowerCase().includes(q)
      })
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
  }, [items, query, category, stateFilter])

  function setItemState(id: string, next: ActionState) {
    const target = items.find((i) => i.id === id)
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, state: next } : i)))
    if (target) {
      if (next === 'resolved') notify(`Resolved: ${target.title}`)
      else if (next === 'snoozed') notify(`Snoozed for 24h: ${target.title}`)
      else notify(`Reopened: ${target.title}`)
    }
  }

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">
            <Zap className="size-3.5 text-gold" aria-hidden="true" />
            Automated Triage
          </p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Smart Action Center
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Prioritized exceptions across billing, delivery risks, client renewals and team capacity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setItems(initialActions)
            setStateFilter('open')
            setCategory('all')
            notify('Action queue refreshed')
          }}
          className="inline-flex h-10 items-center gap-2 self-start rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-(--shadow-card) transition-colors hover:border-primary/30 hover:bg-secondary/50 md:self-auto"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Refresh signals
        </button>
      </section>

      <section aria-label="Action summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Open Queue', value: String(summary.open), hint: 'Need review today', icon: Zap, tone: 'bg-gold-soft text-gold-foreground' },
          { label: 'Critical Priority', value: String(summary.critical), hint: 'Immediate escalation', icon: BellRing, tone: 'bg-destructive/10 text-destructive' },
          { label: 'Snoozed', value: String(summary.snoozed), hint: 'Deferred 24 hours', icon: Clock, tone: 'bg-muted text-muted-foreground' },
          { label: 'Resolved', value: String(summary.resolved), hint: 'Cleared from queue', icon: CheckCircle2, tone: 'bg-secondary text-primary' },
        ].map((card, i) => {
          const Icon = card.icon
          return (
            <article
              key={card.label}
              className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)"
              style={{ animationDelay: `${60 + i * 50}ms` }}
            >
              <span className={cn('flex size-10 items-center justify-center rounded-xl', card.tone)}>
                <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-0.5">
                <h3 className="text-sm font-medium text-muted-foreground">{card.label}</h3>
                <p className="text-[26px] leading-tight font-semibold tracking-tight text-foreground tabular-nums">{card.value}</p>
                <p className="text-xs text-muted-foreground">{card.hint}</p>
              </div>
            </article>
          )
        })}
      </section>

      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)" style={{ animationDelay: '220ms' }}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <label htmlFor="actions-search" className="sr-only">
              Search actions
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id="actions-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search alerts, clients or impact…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
          </div>

          <div role="group" aria-label="Action queue state" className="flex items-center gap-1 self-start rounded-lg bg-muted p-1">
            {(
              [
                { key: 'open', label: `Open (${summary.open})` },
                { key: 'snoozed', label: `Snoozed (${summary.snoozed})` },
                { key: 'resolved', label: `Resolved (${summary.resolved})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={stateFilter === tab.key}
                onClick={() => setStateFilter(tab.key)}
                className={cn(
                  'h-8 rounded-md px-3 text-xs font-semibold transition-all',
                  stateFilter === tab.key ? 'bg-card text-primary shadow-(--shadow-card)' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'finance', 'project', 'team', 'client'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-all',
                category === cat
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground',
              )}
            >
              {cat === 'all' ? 'All categories' : actionCategoryLabels[cat]}
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Action items" className="flex flex-col gap-3">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
              <Sparkles className="size-6" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-foreground">
              {stateFilter === 'open' ? 'Queue is all clear' : `No ${stateFilter} actions`}
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Switch tabs or adjust your category filter to review other operational signals.
            </p>
          </div>
        ) : (
          visible.map((item, idx) => {
            const Icon = categoryIcons[item.category]
            const priority = priorityStyles[item.priority]
            const owner = getMember(item.ownerId)
            return (
              <article
                key={item.id}
                style={{ animationDelay: `${260 + Math.min(idx, 8) * 35}ms` }}
                className="reveal flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) transition-all hover:border-primary/25 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4">
                  <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-primary">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={cn('text-[15px] font-semibold text-foreground', item.state === 'resolved' && 'line-through opacity-70')}>
                        {item.title}
                      </h3>
                      <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-semibold', priority.className)}>
                        {priority.label}
                      </span>
                      {item.impact ? (
                        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-foreground">
                          {item.impact}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <span className="flex size-5 items-center justify-center rounded-full bg-secondary text-[9px] font-semibold text-primary">
                          {owner.initials}
                        </span>
                        {owner.name}
                      </span>
                      <span>·</span>
                      <span>{actionCategoryLabels[item.category]}</span>
                      <span>·</span>
                      <span className="font-mono text-[11px]">{item.dueLabel}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                  <Link
                    href={item.targetHref}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:bg-primary/90"
                  >
                    {item.cta}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                  {item.state === 'open' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setItemState(item.id, 'snoozed')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Clock className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        Snooze
                      </button>
                      <button
                        type="button"
                        onClick={() => setItemState(item.id, 'resolved')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-primary hover:bg-secondary"
                      >
                        <Check className="size-3.5" aria-hidden="true" />
                        Resolve
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setItemState(item.id, 'open')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      Reopen
                    </button>
                  )}
                </div>
              </article>
            )
          })
        )}
      </section>

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
