'use client'

import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { cn } from '@/lib/utils'
import { formatCurrency, revenueSeries } from '@/lib/dashboard-data'
import { Panel } from './panel'

const ranges = [
  { key: '3M', months: 3 },
  { key: '6M', months: 6 },
  { key: '12M', months: 12 },
] as const

type TooltipPayload = { dataKey: string; value: number }

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipPayload[]; label?: string }) {
  if (!active || !payload?.length) return null
  const revenue = payload.find((p) => p.dataKey === 'revenue')?.value ?? 0
  const expenses = payload.find((p) => p.dataKey === 'expenses')?.value ?? 0
  return (
    <div className="min-w-44 rounded-xl border border-border bg-card p-3 text-xs shadow-(--shadow-lift)">
      <p className="mb-2 font-semibold text-foreground">{label} 2026</p>
      <div className="flex flex-col gap-1.5">
        <p className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
            Revenue
          </span>
          <span className="font-mono font-medium text-foreground tabular-nums">{formatCurrency(revenue)}</span>
        </p>
        <p className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="size-2 rounded-full bg-gold" aria-hidden="true" />
            Expenses
          </span>
          <span className="font-mono font-medium text-foreground tabular-nums">{formatCurrency(expenses)}</span>
        </p>
        <p className="mt-1 flex items-center justify-between gap-4 border-t border-border pt-1.5">
          <span className="text-muted-foreground">Net margin</span>
          <span className="font-mono font-semibold text-primary tabular-nums">
            {Math.round(((revenue - expenses) / revenue) * 100)}%
          </span>
        </p>
      </div>
    </div>
  )
}

export function RevenueChart({ className }: { className?: string }) {
  const [range, setRange] = useState<(typeof ranges)[number]['key']>('12M')
  const months = ranges.find((r) => r.key === range)?.months ?? 12
  const data = revenueSeries.slice(-months)
  const total = data.reduce((sum, d) => sum + d.revenue, 0)
  const net = data.reduce((sum, d) => sum + d.revenue - d.expenses, 0)

  return (
    <Panel
      id="revenue"
      title="Revenue analytics"
      description="Recognized revenue against operating expenses"
      className={className}
      bodyClassName="flex flex-col"
      delay={240}
      action={
        <div role="group" aria-label="Select time range" className="flex rounded-lg border border-border bg-background p-0.5">
          {ranges.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              aria-pressed={range === r.key}
              className={cn(
                'rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-all',
                range === r.key ? 'bg-card text-primary shadow-(--shadow-card)' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {r.key}
            </button>
          ))}
        </div>
      }
    >
      <div className="mb-5 flex flex-wrap items-end gap-x-8 gap-y-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-muted-foreground">Total revenue</span>
          <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{formatCurrency(total)}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-muted-foreground">Net profit</span>
          <span className="text-2xl font-semibold tracking-tight text-primary tabular-nums">{formatCurrency(net)}</span>
        </div>
        <div className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full bg-primary" aria-hidden="true" />
            Revenue
          </span>
          <span className="flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full bg-gold" aria-hidden="true" />
            Expenses
          </span>
        </div>
      </div>

      <div className="h-64 w-full md:h-72 xl:h-auto xl:min-h-72 xl:flex-1" role="img" aria-label={`Revenue and expenses for the last ${months} months`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="fill-revenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="fill-expenses" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.16} />
                <stop offset="100%" stopColor="var(--gold)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              dy={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={52}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
              tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--primary)', strokeOpacity: 0.25, strokeWidth: 1 }} />
            <Area
              type="monotone"
              dataKey="expenses"
              stroke="var(--gold)"
              strokeWidth={2}
              fill="url(#fill-expenses)"
              animationDuration={700}
            />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="var(--primary)"
              strokeWidth={2.25}
              fill="url(#fill-revenue)"
              activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--card)' }}
              animationDuration={700}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
