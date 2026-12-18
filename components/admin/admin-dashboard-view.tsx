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
import {
  initialAdminPayments,
  initialAdminSubscriptions,
  initialAdminUsers,
  initialAdminWorkspaces,
  revenueSeriesPreview,
} from '@/lib/admin-data'
import { cn } from '@/lib/utils'

const paymentBadge: Record<string, string> = {
  succeeded: 'bg-secondary text-primary',
  pending: 'bg-gold-soft text-gold-foreground',
  failed: 'bg-destructive/10 text-destructive',
}

export function AdminDashboardView() {
  const totalUsers = initialAdminUsers.length
  const totalWorkspaces = initialAdminWorkspaces.length
  const activeSubscriptions = initialAdminSubscriptions.filter(
    (s) => s.status === 'active' || s.status === 'trialing',
  ).length
  const totalRevenue = initialAdminPayments
    .filter((p) => p.status === 'succeeded')
    .reduce((sum, p) => sum + p.amount, 0)

  const statusBreakdown = [
    {
      label: 'Active',
      count: initialAdminSubscriptions.filter((s) => s.status === 'active').length,
      tone: 'bg-primary',
    },
    {
      label: 'Trialing',
      count: initialAdminSubscriptions.filter((s) => s.status === 'trialing').length,
      tone: 'bg-gold',
    },
    {
      label: 'Expired',
      count: initialAdminSubscriptions.filter((s) => s.status === 'expired').length,
      tone: 'bg-muted-foreground',
    },
    {
      label: 'Cancelled',
      count: initialAdminSubscriptions.filter((s) => s.status === 'cancelled').length,
      tone: 'bg-destructive',
    },
  ]

  const kpis = [
    {
      label: 'Total Registered Users',
      value: String(totalUsers),
      hint: `${initialAdminUsers.filter((u) => u.emailVerified).length} email verified`,
      icon: Users,
      href: '/admin/users',
    },
    {
      label: 'Total Workspaces',
      value: String(totalWorkspaces),
      hint: `${initialAdminWorkspaces.filter((w) => w.status === 'active').length} active tenants`,
      icon: Building2,
      href: '/admin/workspaces',
    },
    {
      label: 'Active Subscriptions',
      value: String(activeSubscriptions),
      hint: `${initialAdminSubscriptions.length} total records`,
      icon: Layers,
      href: '/admin/plans',
    },
    {
      label: 'Total Revenue (Preview)',
      value: `$${totalRevenue.toLocaleString()}`,
      hint: 'Succeeded preview payments',
      icon: DollarSign,
      href: '/admin/payments',
    },
  ]

  return (
    <AdminShell
      title="Platform Overview"
      subtitle="Platform-wide SaaS metrics, recent signups, payments and subscription health (preview data)."
    >
      <section aria-label="Platform metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((item, idx) => {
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
              <p className="text-xs text-muted-foreground">6-month subscription revenue trajectory (UI preview)</p>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1 font-mono text-xs font-semibold text-primary">
              +13.7% MoM
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeriesPreview} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
                  tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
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
              {statusBreakdown.map((item) => {
                const pct = Math.round((item.count / initialAdminSubscriptions.length) * 100)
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

          <ul className="divide-y divide-border">
            {initialAdminUsers.slice(0, 5).map((usr) => (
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
        </section>

        <section className="reveal flex flex-col rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          <header className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-foreground">Recent Payments</h2>
              <p className="text-xs text-muted-foreground">Latest billing transactions and settlement states</p>
            </div>
            <Link href="/admin/payments" className="text-xs font-semibold text-primary hover:underline">
              View all
            </Link>
          </header>

          <ul className="divide-y divide-border">
            {initialAdminPayments.slice(0, 5).map((pay) => (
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
        </section>
      </div>
    </AdminShell>
  )
}
