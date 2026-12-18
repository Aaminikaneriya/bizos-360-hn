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
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ActionCategory, ActionPriority, ActionState } from '@/lib/actions-data'
import { actionCategoryLabels } from '@/lib/actions-data'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import { cn } from '@/lib/utils'

type ApiActionItem = {
  id: string
  title: string
  detail: string
  category: ActionCategory
  priority: ActionPriority
  state: ActionState
  cta: string
  targetHref: string
  dueLabel: string
  dueDate?: string
  ownerId: string
  ownerName: string
  ownerInitials: string
  impact?: string
}

type TeamOption = { id: string; name: string }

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

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

export function ActionsWorkspace() {
  const session = useSession()
  const [items, setItems] = useState<ApiActionItem[]>([])
  const [members, setMembers] = useState<TeamOption[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | ActionCategory>('all')
  const [stateFilter, setStateFilter] = useState<ActionState>('open')
  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [newCategory, setNewCategory] = useState<ActionCategory>('project')
  const [priority, setPriority] = useState<ActionPriority>('high')
  const [dueDate, setDueDate] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [impact, setImpact] = useState('')
  const [formError, setFormError] = useState('')
  const { message, notify, dismiss } = useToast()

  const canManage = ['Owner', 'Admin', 'Manager'].includes(session.membership?.role || '')

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    setLoading(true)
    Promise.all([
      apiFetch<{ items: ApiActionItem[] }>('/api/actions'),
      apiFetch<{ members: TeamOption[] }>('/api/team'),
    ])
      .then(([actRes, teamRes]) => {
        setItems(actRes.items)
        setMembers(teamRes.members)
      })
      .catch(() => null)
      .finally(() => setLoading(false))
  }, [session.loading, session.authenticated, session.workspace?.id])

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
        return `${i.title} ${i.detail} ${i.impact ?? ''} ${i.ownerName}`.toLowerCase().includes(q)
      })
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
  }, [items, query, category, stateFilter])

  async function setItemState(id: string, next: ActionState) {
    try {
      const res = await apiFetch<{ item: ApiActionItem }>(`/api/actions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ state: next }),
      })
      setItems((prev) => prev.map((i) => (i.id === id ? res.item : i)))
      notify(next === 'resolved' ? `Resolved: ${res.item.title}` : next === 'snoozed' ? `Snoozed: ${res.item.title}` : `Reopened: ${res.item.title}`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Update failed')
    }
  }

  async function deleteItem(id: string) {
    try {
      await apiFetch(`/api/actions/${id}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((i) => i.id !== id))
      notify('Action deleted')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Delete failed')
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (title.trim().length < 3 || detail.trim().length < 3) {
      setFormError('Enter both a title and description.')
      return
    }
    try {
      const res = await apiFetch<{ item: ApiActionItem }>('/api/actions', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          detail: detail.trim(),
          category: newCategory,
          priority,
          dueDate,
          dueLabel: dueDate || 'Today',
          impact: impact.trim(),
          ...(ownerId ? { ownerId } : {}),
        }),
      })
      setItems((prev) => [res.item, ...prev])
      setTitle('')
      setDetail('')
      setImpact('')
      setDueDate('')
      setFormError('')
      setCreateOpen(false)
      notify('Smart action created')
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Failed to create action')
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
        {canManage ? (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90 md:self-auto"
          >
            <Plus className="size-4" aria-hidden="true" />
            New action
          </button>
        ) : null}
      </section>

      <section aria-label="Action summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: 'Open Queue', value: String(summary.open), hint: 'Need review today', icon: Zap, tone: 'bg-gold-soft text-gold-foreground' },
          { label: 'Critical Priority', value: String(summary.critical), hint: 'Immediate escalation', icon: BellRing, tone: 'bg-destructive/10 text-destructive' },
          { label: 'Snoozed', value: String(summary.snoozed), hint: 'Deferred items', icon: Clock, tone: 'bg-muted text-muted-foreground' },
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

      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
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
              placeholder="Search alerts, owners or impact…"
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
        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl border border-border bg-card" />
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-xl bg-secondary text-primary">
              <Sparkles className="size-6" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-foreground">
              {stateFilter === 'open' ? 'Queue is all clear' : `No ${stateFilter} actions`}
            </p>
          </div>
        ) : (
          visible.map((item) => {
            const Icon = categoryIcons[item.category] || Briefcase
            const pr = priorityStyles[item.priority]
            return (
              <article
                key={item.id}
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
                      <span className={cn('rounded-md px-2 py-0.5 text-[11px] font-semibold', pr.className)}>{pr.label}</span>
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
                          {item.ownerInitials}
                        </span>
                        {item.ownerName}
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
                    href={item.targetHref || '/overview'}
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
                      Reopen
                    </button>
                  )}
                  {canManage ? (
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      aria-label="Delete action"
                      className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </article>
            )
          })
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="flex flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-lg">
          <DialogHeader className="border-b border-border px-6 pt-6 pb-4">
            <DialogTitle className="text-lg font-semibold">Create smart action</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Assign a priority follow-up or operational alert to a team member.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="flex flex-col gap-4 px-6 py-5">
            {formError ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {formError}
              </p>
            ) : null}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-title" className="text-xs font-semibold text-foreground">
                Title
              </label>
              <input id="act-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Review Q1 renewal terms" className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-detail" className="text-xs font-semibold text-foreground">
                Details
              </label>
              <textarea
                id="act-detail"
                rows={3}
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="Context and expected action…"
                className={`${inputClass} h-auto resize-none py-2`}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="act-cat" className="text-xs font-semibold text-foreground">
                  Category
                </label>
                <Select value={newCategory} onValueChange={(v) => v && setNewCategory(v as ActionCategory)}>
                  <SelectTrigger id="act-cat" className="h-10! w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="project">Projects</SelectItem>
                    <SelectItem value="team">Team</SelectItem>
                    <SelectItem value="client">Clients</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="act-pri" className="text-xs font-semibold text-foreground">
                  Priority
                </label>
                <Select value={priority} onValueChange={(v) => v && setPriority(v as ActionPriority)}>
                  <SelectTrigger id="act-pri" className="h-10! w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="act-owner" className="text-xs font-semibold text-foreground">
                  Assign to
                </label>
                <Select value={ownerId} onValueChange={(v) => v && setOwnerId(v)}>
                  <SelectTrigger id="act-owner" className="h-10! w-full bg-card">
                    <SelectValue placeholder="Me" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="act-due" className="text-xs font-semibold text-foreground">
                  Due date
                </label>
                <input id="act-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-impact" className="text-xs font-semibold text-foreground">
                Impact tag (optional)
              </label>
              <input id="act-impact" value={impact} onChange={(e) => setImpact(e.target.value)} placeholder="e.g. $24,000 ARR" className={inputClass} />
            </div>
            <DialogFooter className="-mx-6 -mb-5 mt-2 rounded-b-2xl border-t border-border bg-muted/50 px-6 py-4">
              <button type="button" onClick={() => setCreateOpen(false)} className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium">
                Cancel
              </button>
              <button type="submit" className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground">
                Create action
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
