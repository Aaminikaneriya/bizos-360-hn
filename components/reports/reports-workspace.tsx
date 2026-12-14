'use client'

import { BarChart3, CalendarCheck, CircleDollarSign, Download, Gauge, TrendingUp, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Panel } from '@/components/dashboard/panel'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { apiFetch } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import { formatCurrency } from '@/lib/dashboard-data'
import { formatCompactCurrency } from '@/lib/projects-data'
import { cn } from '@/lib/utils'

const timeframes = [
  { key: '3M', label: 'Last 3M', months: 3 },
  { key: '6M', label: 'Last 6M', months: 6 },
  { key: '12M', label: 'Last 12M', months: 12 },
] as const

type ReportsPayload = {
  revenueSeries: { month: string; revenue: number; expenses: number }[]
  departmentPerformance: { dept: string; billable: number; utilization: number; members: number }[]
  teamSummary: { totalMembers: number; avgUtilization: number; totalAllocatedHours: number; totalCapacityHours: number }
  attendanceSummary: { totalShifts: number; totalWorkedHours: number; pendingLeaves: number; approvedLeaves: number }
  taskSummary: { total: number; done: number; inProgress: number }
  topClients: { id: string; company: string; industry: string; status: string; annualValue: number }[]
  projectBudgets: { id: string; slug: string; name: string; budget: number; spent: number; progress: number; status: string }[]
}

export function ReportsWorkspace() {
  const session = useSession()
  const [range, setRange] = useState<(typeof timeframes)[number]['key']>('12M')
  const [data, setData] = useState<ReportsPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const { message, notify, dismiss } = useToast()

  const monthsCount = timeframes.find((t) => t.key === range)?.months ?? 12

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    setLoading(true)
    apiFetch<ReportsPayload>(`/api/reports?months=${monthsCount}`)
      .then((res) => setData(res))
      .catch(() => null)
      .finally(() => setLoading(false))
  }, [session.loading, session.authenticated, session.workspace?.id, monthsCount])

  function handleExport() {
    if (!data) return
    const lines = [
      'Month,Revenue,Expenses,NetProfit',
      ...data.revenueSeries.map((s) => `${s.month},${s.revenue},${s.expenses},${s.revenue - s.expenses}`),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `bizos-financial-report-${range}.csv`
    link.click()
    URL.revokeObjectURL(url)
    notify(`Exported ${range} financial & delivery report`)
  }

  if (loading || !data) {
    return (
      <div className="flex flex-col gap-6">
        <div className="h-16 w-72 animate-pulse rounded-2xl bg-muted" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      </div>
    )
  }

  const periodRev = data.revenueSeries.reduce((s, d) => s + d.revenue, 0)
  const periodExp = data.revenueSeries.reduce((s, d) => s + d.expenses, 0)
  const margin = periodRev ? Math.round(((periodRev - periodExp) / periodRev) * 100) : 0
  const totalBudget = data.projectBudgets.reduce((s, p) => s + p.budget, 0)
  const totalSpent = data.projectBudgets.reduce((s, p) => s + p.spent, 0)

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Business Intelligence</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Reports &amp; Analytics
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Live database analytics across revenue, employee utilization, attendance hours and project margins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Reporting timeframe" className="flex rounded-lg border border-border bg-card p-1">
            {timeframes.map((tf) => (
              <button
                key={tf.key}
                type="button"
                aria-pressed={range === tf.key}
                onClick={() => setRange(tf.key)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-semibold transition-all',
                  range === tf.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {tf.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-(--shadow-card) hover:border-primary/30 hover:bg-secondary/50"
          >
            <Download className="size-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </section>

      <section aria-label="Executive KPIs" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: `Period Revenue (${range})`, value: formatCurrency(periodRev), hint: `Net: ${formatCurrency(periodRev - periodExp)}`, icon: CircleDollarSign },
          { label: 'Operating Margin', value: `${margin}%`, hint: `Est. expenses: ${formatCurrency(periodExp)}`, icon: TrendingUp },
          { label: 'Team Utilization', value: `${data.teamSummary.avgUtilization}%`, hint: `${data.teamSummary.totalMembers} team seats`, icon: Users },
          {
            label: 'Attendance Logged',
            value: `${data.attendanceSummary.totalWorkedHours}h`,
            hint: `${data.attendanceSummary.totalShifts} shifts · ${data.attendanceSummary.pendingLeaves} pending PTO`,
            icon: CalendarCheck,
          },
        ].map((card, i) => {
          const Icon = card.icon
          return (
            <article
              key={card.label}
              className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)"
              style={{ animationDelay: `${60 + i * 50}ms` }}
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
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

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Revenue vs. Operating Expenses" description="Aggregated from workspace invoices" delay={200}>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenueSeries} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="rep-rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="var(--gold)" strokeWidth={2} fill="none" />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="var(--primary)" strokeWidth={2.25} fill="url(#rep-rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Billable Capacity by Department" description="Estimated monthly billable run rate ($)" delay={260}>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.departmentPerformance} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                <XAxis dataKey="dept" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
                <Bar dataKey="billable" name="Monthly billable" fill="var(--primary)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Top Accounts by Annual Value" description="Live CRM client value distribution" delay={300}>
          <ul className="divide-y divide-border">
            {data.topClients.map((client) => (
              <li key={client.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold text-foreground">{client.company}</span>
                  <span className="text-xs text-muted-foreground">
                    {client.industry || 'General'} · {client.status}
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold text-primary tabular-nums">{formatCurrency(client.annualValue)}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Project Budget Utilization"
          description={`${totalBudget ? Math.round((totalSpent / totalBudget) * 100) : 0}% portfolio burn (${data.taskSummary.done}/${data.taskSummary.total} tasks completed)`}
          action={<BarChart3 className="size-4 text-gold" aria-hidden="true" />}
          delay={340}
        >
          <ul className="flex flex-col gap-4">
            {data.projectBudgets.map((p) => {
              const pct = p.budget ? Math.round((p.spent / p.budget) * 100) : 0
              const over = p.spent > p.budget
              return (
                <li key={p.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">{p.name}</span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {formatCompactCurrency(p.spent)} / {formatCompactCurrency(p.budget)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn('h-full rounded-full', over ? 'bg-destructive' : pct >= 85 ? 'bg-gold' : 'bg-primary')}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
