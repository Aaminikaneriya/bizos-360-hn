'use client'

import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Layers,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AdminShell } from '@/components/admin/admin-shell'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const paymentBadge: Record<string, string> = {
  succeeded: 'bg-secondary text-primary',
  pending: 'bg-gold-soft text-gold-foreground',
  failed: 'bg-destructive/10 text-destructive',
}

type DashboardPayload = {
  metrics: {
    totalUsers: number
    verifiedUsers: number
    totalWorkspaces: number
    activeWorkspaces: number
    activeSubscriptions: number
    totalSubscriptions: number
    totalRevenue: number
    estimatedMrr: number
  }
  statusBreakdown: { label: string; count: number; tone: string }[]
  revenueSeries: { month: string; revenue: number; subscriptions: number }[]
  recentUsers: {
    id: string
    name: string
    email: string
    initials: string
    emailVerified: boolean
    registeredAt: string
    workspaceName: string
  }[]
  recentPayments: {
    id: string
    reference: string
    workspaceName: string
    planName: string
    amount: number
    currency: string
    status: string
  }[]
}

export function AdminDashboardView() {
  const [data, setData] = useState<DashboardPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch<DashboardPayload>('/api/admin/dashboard')
      setData(res)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load platform overview.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    apiFetch<DashboardPayload>('/api/admin/dashboard')
      .then((res) => {
        if (active) setData(res)
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiClientError ? err.message : 'Unable to load platform overview.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <AdminShell
      title="Platform Overview"
      subtitle="Live MongoDB metrics across registered users, tenant workspaces, subscriptions and confirmed payments."
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      ) : error || !data ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-10 text-center">
          <p className="text-sm font-medium text-destructive">{error || 'Unable to load data.'}</p>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <section aria-label="Platform metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: 'Total Registered Users',
                value: String(data.metrics.totalUsers),
                hint: `${data.metrics.verifiedUsers} email verified`,
                icon: Users,
                href: '/admin/users',
              },
              {
                label: 'Total Workspaces',
                value: String(data.metrics.totalWorkspaces),
                hint: `${data.metrics.activeWorkspaces} active tenants`,
                icon: Building2,
                href: '/admin/workspaces',
              },
              {
                label: 'Active Subscriptions',
                value: String(data.metrics.activeSubscriptions),
                hint: `${data.metrics.totalSubscriptions} total records`,
                icon: Layers,
                href: '/admin/plans',
              },
              {
                label: 'Confirmed Revenue',
                value: `$${data.metrics.totalRevenue.toLocaleString()}`,
                hint: `$${data.metrics.estimatedMrr.toLocaleString()}/mo active plan MRR`,
                icon: DollarSign,
                href: '/admin/payments',
              },
            ].map((item, idx) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className="reveal group flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-(--shadow-lift)"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
                      <Icon className="size-5" strokeWidth={1.75} />
                    </span>
                    <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                    <p className="text-[28px] leading-tight font-semibold tracking-tight text-foreground tabular-nums">
                      {item.value}
                    </p>
                    <p className="text-xs text-muted-foreground">{item.hint}</p>
                  </div>
                </Link>
              )
            })}
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <section className="reveal flex flex-col rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) xl:col-span-2">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-foreground">Platform Revenue Trend</h2>
                  <p className="text-xs text-muted-foreground">6-month confirmed Stripe checkout settlements</p>
                </div>
                <span className="rounded-full bg-secondary px-3 py-1 font-mono text-xs font-semibold text-primary">
                  Live ledger
                </span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.revenueSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="adminRevFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#236b50" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#236b50" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e8ede9" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: '#737d76', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: '#737d76', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => `$${v.toLocaleString()}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e8ede9',
                        borderRadius: 12,
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#236b50"
                      strokeWidth={2.25}
                      fillOpacity={1}
                      fill="url(#adminRevFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="reveal flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
              <div>
                <h2 className="text-[15px] font-semibold text-foreground">Subscription Status Overview</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Distribution across all workspace plans</p>

                <div className="mt-5 flex flex-col gap-4">
                  {data.statusBreakdown.map((item) => {
                    const denom = Math.max(1, data.metrics.totalSubscriptions)
                    const pct = data.metrics.totalSubscriptions ? Math.round((item.count / denom) * 100) : 0
                    return (
                      <div key={item.label} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-foreground">{item.label}</span>
                          <span className="font-mono text-muted-foreground tabular-nums">
                            {item.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div className={cn('h-full rounded-full transition-all', item.tone)} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <Link
                href="/admin/plans"
                className="mt-6 inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted"
              >
                Manage Plans &amp; Subscriptions
              </Link>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="reveal flex flex-col rounded-2xl border border-border bg-card shadow-(--shadow-card)">
              <header className="flex items-center justify-between border-b border-border px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-foreground">Recent Registrations</h2>
                  <p className="text-xs text-muted-foreground">Newest user accounts across tenants</p>
                </div>
                <Link href="/admin/users" className="text-xs font-semibold text-primary hover:underline">
                  View all
                </Link>
              </header>

              {data.recentUsers.length === 0 ? (
                <div className="px-5 py-12 text-center text-xs text-muted-foreground">No registered users yet.</div>
              ) : (
                <ul className="divide-y divide-border">
                  {data.recentUsers.map((usr) => (
                    <li key={usr.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                          {usr.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{usr.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {usr.email} · {usr.workspaceName}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                            usr.emailVerified ? 'bg-secondary text-primary' : 'bg-gold-soft text-gold-foreground',
                          )}
                        >
                          {usr.emailVerified ? <CheckCircle2 className="size-3" /> : <Clock className="size-3" />}
                          {usr.emailVerified ? 'Verified' : 'Pending'}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">{usr.registeredAt}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="reveal flex flex-col rounded-2xl border border-border bg-card shadow-(--shadow-card)">
              <header className="flex items-center justify-between border-b border-border px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-foreground">Recent Payments</h2>
                  <p className="text-xs text-muted-foreground">Confirmed Stripe checkout payment settlements</p>
                </div>
                <Link href="/admin/payments" className="text-xs font-semibold text-primary hover:underline">
                  View all
                </Link>
              </header>

              {data.recentPayments.length === 0 ? (
                <div className="px-5 py-12 text-center text-xs text-muted-foreground">
                  No Stripe payments recorded yet.
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {data.recentPayments.map((pay) => (
                    <li key={pay.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                          <CreditCard className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{pay.workspaceName}</p>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            {pay.reference} · {pay.planName}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                          {pay.currency} {pay.amount.toLocaleString()}
                        </span>
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize', paymentBadge[pay.status])}>
                          {pay.status}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </AdminShell>
  )
}
