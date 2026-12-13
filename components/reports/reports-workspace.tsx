'use client'

import { BarChart3, CircleDollarSign, Download, Gauge, TrendingUp, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Panel } from '@/components/dashboard/panel'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { initialClients } from '@/lib/crm-data'
import { formatCurrency, revenueSeries } from '@/lib/dashboard-data'
import { formatCompactCurrency, seedProjects } from '@/lib/projects-data'
import { initialTeam } from '@/lib/team-data'
import { cn } from '@/lib/utils'

const timeframes = [
  { key: '3M', label: 'Q4 2026', months: 3 },
  { key: '6M', label: 'H2 2026', months: 6 },
  { key: '12M', label: 'FY 2026', months: 12 },
] as const

const departmentPerformance = [
  { dept: 'Engineering', billable: 142000, utilization: 91 },
  { dept: 'Design', billable: 118500, utilization: 88 },
  { dept: 'Strategy', billable: 109400, utilization: 89 },
  { dept: 'Client Success', billable: 86200, utilization: 83 },
  { dept: 'QA', billable: 54800, utilization: 73 },
]

export function ReportsWorkspace() {
  const [range, setRange] = useState<(typeof timeframes)[number]['key']>('12M')
  const { message, notify, dismiss } = useToast()

  const series = useMemo(() => {
    const count = timeframes.find((t) => t.key === range)?.months ?? 12
    return revenueSeries.slice(-count)
  }, [range])

  const totals = useMemo(() => {
    const rev = series.reduce((s, d) => s + d.revenue, 0)
    const exp = series.reduce((s, d) => s + d.expenses, 0)
    const margin = rev ? Math.round(((rev - exp) / rev) * 100) : 0
    const avgUtil = Math.round(
      (initialTeam.reduce((s, m) => s + m.allocatedHours, 0) /
        Math.max(1, initialTeam.reduce((s, m) => s + m.capacityHours, 0))) *
        100,
    )
    const totalBudget = seedProjects.reduce((s, p) => s + p.budget, 0)
    const totalSpent = seedProjects.reduce((s, p) => s + p.spent, 0)
    return { rev, exp, profit: rev - exp, margin, avgUtil, totalBudget, totalSpent }
  }, [series])

  const topClients = useMemo(
    () => [...initialClients].sort((a, b) => b.annualValue - a.annualValue).slice(0, 6),
    [],
  )

  function handleExport() {
    const lines = [
      'Month,Revenue,Expenses,NetProfit',
      ...series.map((s) => `${s.month},${s.revenue},${s.expenses},${s.revenue - s.expenses}`),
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

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Business Intelligence</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Reports &amp; Analytics
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Recognized revenue, operating margins, team utilization and portfolio budget health.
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
          { label: `Period Revenue (${range})`, value: formatCurrency(totals.rev), hint: `Net: ${formatCurrency(totals.profit)}`, icon: CircleDollarSign },
          { label: 'Operating Margin', value: `${totals.margin}%`, hint: `Expenses: ${formatCurrency(totals.exp)}`, icon: TrendingUp },
          { label: 'Team Utilization', value: `${totals.avgUtil}%`, hint: `${initialTeam.length} active team seats`, icon: Users },
          { label: 'Portfolio Burn', value: `${Math.round((totals.totalSpent / totals.totalBudget) * 100)}%`, hint: `${formatCompactCurrency(totals.totalSpent)} of ${formatCompactCurrency(totals.totalBudget)}`, icon: Gauge },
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
        <Panel title="Revenue vs. Operating Expenses" description="Monthly recognized billing trend" delay={200}>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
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
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={{ borderRadius: '12px', borderColor: 'var(--border)' }}
                />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="var(--gold)" strokeWidth={2} fill="none" />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="var(--primary)" strokeWidth={2.25} fill="url(#rep-rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Billable Output by Department" description="Quarter-to-date billable contribution ($)" delay={260}>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentPerformance} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
                <XAxis dataKey="dept" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                  contentStyle={{ borderRadius: '12px', borderColor: 'var(--border)' }}
                />
                <Bar dataKey="billable" name="Billable revenue" fill="var(--primary)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Top Accounts by Annual Value" description="Highest-value client relationships" delay={300}>
          <ul className="divide-y divide-border">
            {topClients.map((client) => (
              <li key={client.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold text-foreground">{client.company}</span>
                  <span className="text-xs text-muted-foreground">
                    {client.industry} · {client.status}
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold text-primary tabular-nums">
                  {formatCurrency(client.annualValue)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Project Budget Utilization"
          description="Live contracted spend vs. ceiling"
          action={<BarChart3 className="size-4 text-gold" aria-hidden="true" />}
          delay={340}
        >
          <ul className="flex flex-col gap-4">
            {seedProjects.slice(0, 5).map((p) => {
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
