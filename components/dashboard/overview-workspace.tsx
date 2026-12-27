'use client'

import { ArrowRight, Briefcase, Check, CircleDollarSign, Handshake, Users, Zap } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarClock, CheckCircle2, MessageSquare, UserPlus } from 'lucide-react'
import { ChevronRight } from 'lucide-react'
import { CalendarDays, Plus } from 'lucide-react'
import { KpiCard } from '@/components/dashboard/kpi-card'
import { Panel, PanelLink } from '@/components/dashboard/panel'
import { apiFetch } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import { formatCurrency, type Kpi } from '@/lib/dashboard-data'
import { cn } from '@/lib/utils'

type OverviewPayload = {
  counts: {
    totalClients: number
    activeClients: number
    activeProjects: number
    totalProjects: number
    openTasks: number
    dueTodayTasks: number
    openActions: number
    unreadNotifications: number
  }
  invoiceTotals: { paid: number; pending: number; overdue: number }
  revenueSeries: { month: string; revenue: number; expenses: number }[]
  projects: {
    id: string
    slug: string
    name: string
    client: string
    progress: number
    status: 'On track' | 'At risk' | 'Ahead'
    due: string
    teamCount: number
  }[]
  recentInvoices: {
    id: string
    number: string
    client: string
    amount: number
    status: 'paid' | 'pending' | 'overdue' | 'draft'
    date: string
    currency: string
  }[]
  smartActions: {
    id: string
    title: string
    detail: string
    priority: 'critical' | 'high' | 'normal'
    cta: string
    category: 'finance' | 'project' | 'team' | 'client'
    href: string
  }[]
  activities: {
    id: string
    actor: string
    initials: string
    action: string
    target: string
    type: string
    createdAt: string
  }[]
  deadlines: {
    id: string
    title: string
    project: string
    day: string
    month: string
    daysLeft: number
  }[]
}

const categoryIcon = {
  finance: CircleDollarSign,
  project: Briefcase,
  team: Users,
  client: Handshake,
}

const priorityStyle = {
  critical: { label: 'Critical', className: 'bg-destructive/10 text-destructive' },
  high: { label: 'High', className: 'bg-gold-soft text-gold-foreground' },
  normal: { label: 'Normal', className: 'bg-secondary text-primary' },
}

const projectStatusStyle = {
  'On track': 'bg-secondary text-primary',
  'At risk': 'bg-gold-soft text-gold-foreground',
  Ahead: 'bg-primary text-primary-foreground',
}

const activityIcons: Record<string, { icon: typeof CheckCircle2; className: string }> = {
  payment: { icon: CircleDollarSign, className: 'bg-primary text-primary-foreground' },
  task: { icon: CheckCircle2, className: 'bg-secondary text-primary' },
  client: { icon: UserPlus, className: 'bg-gold-soft text-gold-foreground' },
  comment: { icon: MessageSquare, className: 'bg-muted text-muted-foreground' },
  leave: { icon: CalendarClock, className: 'bg-muted text-muted-foreground' },
}

function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function OverviewWorkspace() {
  const session = useSession()
  const [data, setData] = useState<OverviewPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [range, setRange] = useState<'3M' | '6M' | '12M'>('12M')
  const [resolvedIds, setResolvedIds] = useState<string[]>([])

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let active = true
    apiFetch<OverviewPayload>('/api/overview')
      .then((res) => {
        if (active) setData(res)
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, session.workspace?.id])

  const now = new Date()
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now)

  const firstName = session.user?.name?.split(/\s+/)[0] || 'there'

  if (loading || !data) {
    return (
      <div className="flex flex-col gap-6">
        <div className="h-20 w-72 animate-pulse rounded-2xl bg-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-card xl:col-span-2" />
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      </div>
    )
  }

  const totalRev = data.invoiceTotals.paid + data.invoiceTotals.pending
  const last6 = data.revenueSeries.slice(-6)
  const prevMonthRev = last6.length >= 2 ? last6[last6.length - 2].revenue : 0
  const currMonthRev = last6.length >= 1 ? last6[last6.length - 1].revenue : 0
  const revDelta =
    prevMonthRev > 0 ? Number((((currMonthRev - prevMonthRev) / prevMonthRev) * 100).toFixed(1)) : 0
  const activeClientPct = data.counts.totalClients
    ? Math.round((data.counts.activeClients / data.counts.totalClients) * 100)
    : 0
  const activeProjectPct = data.counts.totalProjects
    ? Math.round((data.counts.activeProjects / data.counts.totalProjects) * 100)
    : 0
  const dueTodayPct = data.counts.openTasks
    ? Math.round((data.counts.dueTodayTasks / data.counts.openTasks) * 100)
    : 0

  const kpis: Kpi[] = [
    {
      id: 'clients',
      label: 'Total Clients',
      value: String(data.counts.totalClients),
      delta: activeClientPct,
      deltaLabel: `${data.counts.activeClients} active accounts`,
      trend: last6.map(() => data.counts.totalClients),
      icon: 'clients',
    },
    {
      id: 'projects',
      label: 'Active Projects',
      value: String(data.counts.activeProjects),
      delta: activeProjectPct,
      deltaLabel: `${data.counts.totalProjects} total in portfolio`,
      trend: last6.map(() => data.counts.activeProjects),
      icon: 'projects',
    },
    {
      id: 'tasks',
      label: 'Pending Tasks',
      value: String(data.counts.openTasks),
      delta: dueTodayPct,
      deltaLabel: `${data.counts.dueTodayTasks} due today`,
      trend: last6.map(() => data.counts.openTasks),
      icon: 'tasks',
    },
    {
      id: 'revenue',
      label: 'Recognized Billing',
      value: formatCurrency(totalRev),
      delta: revDelta,
      deltaLabel: `${formatCurrency(data.invoiceTotals.paid)} collected`,
      trend: last6.map((m) => m.revenue),
      icon: 'revenue',
    },
  ]

  const months = range === '3M' ? 3 : range === '6M' ? 6 : 12
  const chartData = data.revenueSeries.slice(-months)
  const periodRev = chartData.reduce((s, d) => s + d.revenue, 0)
  const periodNet = chartData.reduce((s, d) => s + d.revenue - d.expenses, 0)

  const invTotal = data.invoiceTotals.paid + data.invoiceTotals.pending + data.invoiceTotals.overdue
  const collectionRate = invTotal ? Math.round((data.invoiceTotals.paid / invTotal) * 100) : 0
  const remainingActions = data.smartActions.filter((a) => !resolvedIds.includes(a.id)).length

  async function resolveAction(id: string) {
    setResolvedIds((prev) => [...prev, id])
    await apiFetch(`/api/actions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ state: 'resolved' }),
    }).catch(() => null)
  }

  return (
    <>
      <div className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <CalendarDays className="size-4 text-gold" aria-hidden="true" />
            <time dateTime={now.toISOString().slice(0, 10)}>{dateLabel}</time>
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-balance text-foreground md:text-[28px]">
            {greetingFor(now.getHours())}, {firstName}
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-pretty text-muted-foreground">
            {`${data.counts.activeProjects} active projects and ${data.counts.openActions} priority items in your Smart Action Center.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/clients"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-(--shadow-card) transition-all hover:border-primary/30 hover:bg-secondary/50"
          >
            <UserPlus className="size-4 text-primary" aria-hidden="true" />
            Add client
          </Link>
          <Link
            href="/invoices"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:shadow-(--shadow-lift)"
          >
            <Plus className="size-4" aria-hidden="true" />
            New invoice
          </Link>
        </div>
      </div>

      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, i) => (
          <KpiCard key={kpi.id} kpi={kpi} delay={60 + i * 50} />
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel
          id="revenue"
          title="Revenue analytics"
          description="Recognized billing against operating expenses"
          className="xl:col-span-2"
          bodyClassName="flex flex-col"
          delay={200}
          action={
            <div role="group" aria-label="Select time range" className="flex rounded-lg border border-border bg-background p-0.5">
              {(['3M', '6M', '12M'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  aria-pressed={range === r}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-all',
                    range === r ? 'bg-card text-primary shadow-(--shadow-card)' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          }
        >
          <div className="mb-5 flex flex-wrap items-end gap-x-8 gap-y-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-muted-foreground">Period revenue</span>
              <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{formatCurrency(periodRev)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-muted-foreground">Estimated net profit</span>
              <span className="text-2xl font-semibold tracking-tight text-primary tabular-nums">{formatCurrency(periodNet)}</span>
            </div>
          </div>

          <div className="h-64 w-full md:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="ov-rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={52}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
                <Area type="monotone" dataKey="expenses" stroke="var(--gold)" strokeWidth={2} fill="none" />
                <Area type="monotone" dataKey="revenue" stroke="var(--primary)" strokeWidth={2.25} fill="url(#ov-rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <section
          id="smart-actions"
          aria-labelledby="smart-actions-heading"
          className="reveal relative flex flex-col overflow-hidden rounded-2xl border border-gold/40 bg-card shadow-(--shadow-card)"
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
                  {remainingActions > 0 ? `${remainingActions} actions need attention` : 'All clear — nicely done'}
                </p>
              </div>
            </div>
            <Link href="/actions" className="rounded-md px-2 py-1 text-sm font-medium text-primary hover:bg-secondary">
              View all
            </Link>
          </header>

          <ul className="flex flex-1 flex-col gap-2 px-3 pb-3">
            {data.smartActions.map((action) => {
              const Icon = categoryIcon[action.category] || Briefcase
              const isDone = resolvedIds.includes(action.id)
              const priority = priorityStyle[action.priority]
              return (
                <li
                  key={action.id}
                  className={cn('group flex gap-3 rounded-xl p-3 transition-all duration-300', isDone ? 'opacity-50' : 'hover:bg-muted')}
                >
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
                    <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn('text-sm leading-snug font-semibold text-foreground', isDone && 'line-through')}>{action.title}</p>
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
                          onClick={() => resolveAction(action.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition-all hover:gap-1.5"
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
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel
          id="projects"
          title="Project progress"
          description={`${data.projects.length} recent projects`}
          action={<PanelLink href="/projects">All projects</PanelLink>}
          className="xl:col-span-2"
          bodyClassName="px-0 pb-2"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-sm">
              <thead>
                <tr className="border-y border-border bg-background/60 text-left font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                  <th className="px-5 py-2.5 font-medium">Project</th>
                  <th className="px-3 py-2.5 font-medium">Progress</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 text-right font-medium">Due</th>
                </tr>
              </thead>
              <tbody>
                {data.projects.map((p) => (
                  <tr key={p.id} className="border-b border-border transition-colors last:border-0 hover:bg-background/70">
                    <td className="px-5 py-3.5">
                      <Link href={`/projects/${p.slug}`} className="font-semibold text-foreground hover:text-primary">
                        {p.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">{p.client}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                          <div className={cn('h-full rounded-full', p.status === 'At risk' ? 'bg-gold' : 'bg-primary')} style={{ width: `${p.progress}%` }} />
                        </div>
                        <span className="font-mono text-xs font-medium text-foreground tabular-nums">{p.progress}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className={cn('inline-flex rounded-md px-2 py-0.5 text-xs font-semibold', projectStatusStyle[p.status])}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-muted-foreground tabular-nums">{p.due}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel id="invoices" title="Invoice payments" description="Live ledger summary" action={<PanelLink href="/invoices">Open ledger</PanelLink>}>
          <div className="flex items-end justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-muted-foreground">Total billed</span>
              <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{formatCurrency(invTotal)}</span>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-xs font-medium text-muted-foreground">Collection rate</span>
              <span className="font-mono text-lg font-semibold text-primary tabular-nums">{collectionRate}%</span>
            </div>
          </div>

          <div className="mt-4 flex h-2.5 gap-1 overflow-hidden rounded-full">
            {[
              { val: data.invoiceTotals.paid, cls: 'bg-primary' },
              { val: data.invoiceTotals.pending, cls: 'bg-gold' },
              { val: data.invoiceTotals.overdue, cls: 'bg-destructive' },
            ].map((seg, i) => (
              <div key={i} className={cn('h-full rounded-full', seg.cls)} style={{ width: `${invTotal ? (seg.val / invTotal) * 100 : 0}%` }} />
            ))}
          </div>

          <ul className="mt-4 flex flex-col">
            {data.recentInvoices.map((inv) => (
              <li key={inv.id} className="flex items-center gap-3 border-t border-border py-2.5 first:border-0">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-foreground">{inv.client}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {inv.number} · {inv.date}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-sm font-semibold text-foreground tabular-nums">{formatCurrency(inv.amount)}</span>
                  <span className="text-[11px] font-semibold capitalize text-primary">{inv.status}</span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Panel
          id="activity"
          title="Recent activity"
          description="Live audit trail across workspace"
          action={<PanelLink href="/reports">View reports</PanelLink>}
          className="xl:col-span-2"
        >
          <ol className="relative flex flex-col">
            {data.activities.map((a, idx) => {
              const meta = activityIcons[a.type] || activityIcons.task
              const Icon = meta.icon
              return (
                <li key={a.id} className="relative flex gap-4 pb-5 last:pb-0">
                  {idx < data.activities.length - 1 ? (
                    <span aria-hidden="true" className="absolute top-9 bottom-0 left-4 w-px -translate-x-1/2 bg-border" />
                  ) : null}
                  <span className={cn('relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-card', meta.className)}>
                    <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-foreground">{a.actor}</span> {a.action}{' '}
                      <span className="font-medium text-foreground">{a.target}</span>
                    </p>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {new Date(a.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                </li>
              )
            })}
          </ol>
        </Panel>

        <Panel id="deadlines" title="Upcoming deadlines" description="From workspace tasks" action={<PanelLink href="/tasks">Tasks</PanelLink>} bodyClassName="px-3 pb-3">
          <ul className="flex flex-col gap-1">
            {data.deadlines.map((d) => {
              const urgent = d.daysLeft <= 5
              return (
                <li key={d.id}>
                  <Link href="/tasks" className="group flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-muted">
                    <span
                      className={cn(
                        'flex size-12 shrink-0 flex-col items-center justify-center rounded-xl border',
                        urgent ? 'border-gold/40 bg-gold-soft' : 'border-border bg-background',
                      )}
                    >
                      <span className={cn('font-mono text-[10px] font-medium uppercase', urgent ? 'text-gold-foreground' : 'text-muted-foreground')}>
                        {d.month}
                      </span>
                      <span className="text-base leading-none font-semibold text-foreground tabular-nums">{d.day}</span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-sm font-semibold text-foreground">{d.title}</span>
                      <span className="truncate text-xs text-muted-foreground">{d.project}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>
    </>
  )
}
