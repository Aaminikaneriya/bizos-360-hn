'use client'

import { Activity, Search, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminShell } from '@/components/admin/admin-shell'
import type { ActivityCategory, AdminActivityLog } from '@/lib/admin-data'
import { apiFetch } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const categories: ('all' | ActivityCategory)[] = ['all', 'Auth', 'User', 'Workspace', 'Plan', 'Subscription', 'Settings']

const categoryBadge: Record<ActivityCategory, string> = {
  Auth: 'bg-secondary text-primary',
  User: 'bg-gold-soft text-gold-foreground',
  Workspace: 'bg-primary/10 text-primary',
  Plan: 'bg-muted text-foreground',
  Subscription: 'bg-secondary text-primary',
  Settings: 'bg-muted text-foreground',
}

export function AdminLogsView() {
  const [logs, setLogs] = useState<AdminActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | ActivityCategory>('all')

  useEffect(() => {
    let active = true
    apiFetch<{ logs: AdminActivityLog[] }>('/api/admin/logs')
      .then((res) => {
        if (active) setLogs(res.logs)
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return logs.filter((log) => {
      if (category !== 'all' && log.category !== category) return false
      if (!q) return true
      return `${log.actor} ${log.action} ${log.target} ${log.ipAddress}`.toLowerCase().includes(q)
    })
  }, [logs, query, category])

  return (
    <AdminShell
      title="Admin Activity Logs"
      subtitle="Audit trail of administrative actions across authentication, users, workspaces, plans and settings."
    >
      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search audit events, target or actor…"
            className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium',
                category === cat
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              {cat === 'all' ? 'All events' : cat}
            </button>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-primary" />
        <span>Audit entries never store passwords, OTP codes, or session authentication tokens.</span>
      </div>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading audit logs…</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">
            {logs.length === 0 ? 'No admin activity logs recorded yet.' : 'No audit log entries match your filters.'}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((log) => (
              <li key={log.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                    <Activity className="size-4" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', categoryBadge[log.category])}>
                        {log.category}
                      </span>
                      <span className="text-sm font-semibold text-foreground">{log.action}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Actor: <strong className="text-foreground">{log.actor}</strong> · Target:{' '}
                      <strong className="text-foreground">{log.target}</strong>
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-start text-xs text-muted-foreground sm:items-end">
                  <span className="font-mono">{log.timestamp}</span>
                  <span className="font-mono text-[11px]">IP {log.ipAddress}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  )
}
