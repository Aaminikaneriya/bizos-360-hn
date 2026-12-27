'use client'

import { Building2, Eye, Play, Search, ShieldBan, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminShell } from '@/components/admin/admin-shell'
import { AdminConfirmDialog } from '@/components/admin/confirm-dialog'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { AdminWorkspace, AdminWorkspaceStatus } from '@/lib/admin-data'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const wsStatusBadge: Record<AdminWorkspaceStatus, string> = {
  active: 'bg-secondary text-primary',
  trial: 'bg-gold-soft text-gold-foreground',
  suspended: 'bg-destructive/10 text-destructive',
}

export function AdminWorkspacesView() {
  const [workspaces, setWorkspaces] = useState<AdminWorkspace[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | AdminWorkspaceStatus>('all')
  const [planFilter, setPlanFilter] = useState<'all' | 'Free' | 'Starter' | 'Professional' | 'Business'>('all')
  const [selectedWs, setSelectedWs] = useState<AdminWorkspace | null>(null)
  const [confirmWs, setConfirmWs] = useState<{
    workspace: AdminWorkspace
    nextStatus: 'active' | 'suspended'
  } | null>(null)
  const { message, notify, dismiss } = useToast()

  useEffect(() => {
    let active = true
    apiFetch<{ workspaces: AdminWorkspace[] }>('/api/admin/workspaces')
      .then((res) => {
        if (active) setWorkspaces(res.workspaces)
      })
      .catch((err) => {
        if (active) notify(err instanceof ApiClientError ? err.message : 'Unable to load workspaces.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [notify])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return workspaces.filter((w) => {
      if (statusFilter !== 'all' && w.status !== statusFilter) return false
      if (planFilter !== 'all' && w.planName !== planFilter) return false
      if (!q) return true
      return `${w.name} ${w.ownerName} ${w.ownerEmail} ${w.region}`.toLowerCase().includes(q)
    })
  }, [workspaces, query, statusFilter, planFilter])

  async function updateStatus(ws: AdminWorkspace, nextStatus: 'active' | 'suspended') {
    try {
      await apiFetch(`/api/admin/workspaces/${ws.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      setWorkspaces((prev) => prev.map((w) => (w.id === ws.id ? { ...w, status: nextStatus } : w)))
      if (selectedWs?.id === ws.id) {
        setSelectedWs((prev) => (prev ? { ...prev, status: nextStatus } : null))
      }
      notify(`${ws.name} ${nextStatus === 'suspended' ? 'suspended' : 'reactivated'}`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update workspace status.')
    }
  }

  return (
    <AdminShell
      title="Workspaces Management"
      subtitle="Oversee registered tenant companies, owners, seat utilization and subscription plans."
    >
      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <label htmlFor="admin-ws-search" className="sr-only">
              Search workspaces
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="admin-ws-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company name, owner, email or region…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'Free', 'Starter', 'Professional', 'Business'] as const).map((plan) => (
              <button
                key={plan}
                type="button"
                onClick={() => setPlanFilter(plan)}
                className={cn(
                  'h-9 rounded-lg border px-3 text-xs font-medium transition-colors',
                  planFilter === plan
                    ? 'border-primary/30 bg-secondary text-primary'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {plan === 'all' ? 'All plans' : plan}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'active', 'trial', 'suspended'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium capitalize transition-all',
                statusFilter === st
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              {st === 'all' ? `All workspaces (${workspaces.length})` : st}
            </button>
          ))}
        </div>
      </section>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading workspaces…</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">No workspaces match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Workspace</th>
                  <th className="px-4 py-3.5 font-semibold">Owner</th>
                  <th className="px-4 py-3.5 font-semibold">Plan</th>
                  <th className="px-4 py-3.5 font-semibold">Members</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((ws) => (
                  <tr key={ws.id} className="transition-colors hover:bg-muted/25">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                          <Building2 className="size-4" />
                        </span>
                        <div>
                          <p className="font-semibold text-foreground">{ws.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{ws.region}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-foreground">{ws.ownerName}</p>
                      <p className="text-xs text-muted-foreground">{ws.ownerEmail}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                        {ws.planName}
                      </span>
                      <span className="ml-1.5 text-xs text-muted-foreground capitalize">{ws.billingCycle}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-foreground tabular-nums">
                        <Users className="size-3.5 text-muted-foreground" />
                        {ws.memberCount} / {ws.seatLimit}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize', wsStatusBadge[ws.status])}>
                        {ws.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedWs(ws)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <Eye className="size-3.5" />
                          Inspect
                        </button>
                        {ws.status === 'suspended' ? (
                          <button
                            type="button"
                            onClick={() => setConfirmWs({ workspace: ws, nextStatus: 'active' })}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-secondary px-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                          >
                            <Play className="size-3.5" />
                            Reactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmWs({ workspace: ws, nextStatus: 'suspended' })}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                          >
                            <ShieldBan className="size-3.5" />
                            Suspend
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Sheet open={Boolean(selectedWs)} onOpenChange={(open) => !open && setSelectedWs(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selectedWs ? (
            <div className="flex flex-col gap-5 p-6">
              <SheetHeader className="p-0 text-left">
                <SheetTitle className="text-lg font-semibold">{selectedWs.name}</SheetTitle>
                <SheetDescription className="font-mono text-xs">
                  /{selectedWs.slug} · Created {selectedWs.createdAt}
                </SheetDescription>
              </SheetHeader>

              <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-background p-4 text-xs">
                <div>
                  <dt className="text-muted-foreground">Owner</dt>
                  <dd className="mt-1 font-semibold text-foreground">{selectedWs.ownerName}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Owner Email</dt>
                  <dd className="mt-1 truncate font-medium text-foreground">{selectedWs.ownerEmail}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Plan &amp; Cycle</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {selectedWs.planName} ({selectedWs.billingCycle})
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Monthly Value</dt>
                  <dd className="mt-1 font-mono font-semibold text-foreground">${selectedWs.mrrUsd}/mo</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Seats Used</dt>
                  <dd className="mt-1 font-mono text-foreground">
                    {selectedWs.memberCount} / {selectedWs.seatLimit}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Data Region</dt>
                  <dd className="mt-1 text-foreground">{selectedWs.region}</dd>
                </div>
              </dl>

              <div className="flex items-center gap-2 border-t border-border pt-4">
                {selectedWs.status === 'suspended' ? (
                  <button
                    type="button"
                    onClick={() => setConfirmWs({ workspace: selectedWs, nextStatus: 'active' })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    <Play className="size-3.5" />
                    Reactivate Workspace
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmWs({ workspace: selectedWs, nextStatus: 'suspended' })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 text-xs font-semibold text-destructive hover:bg-destructive hover:text-white"
                  >
                    <ShieldBan className="size-3.5" />
                    Suspend Workspace
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <AdminConfirmDialog
        open={Boolean(confirmWs)}
        onOpenChange={(open) => !open && setConfirmWs(null)}
        title={
          confirmWs?.nextStatus === 'suspended'
            ? `Suspend ${confirmWs.workspace.name}?`
            : `Reactivate ${confirmWs?.workspace.name}?`
        }
        description={
          confirmWs?.nextStatus === 'suspended'
            ? 'Members of this workspace will lose workspace access until reactivated.'
            : 'Restores active workspace access for all workspace members.'
        }
        confirmLabel={confirmWs?.nextStatus === 'suspended' ? 'Suspend Workspace' : 'Reactivate Workspace'}
        tone={confirmWs?.nextStatus === 'suspended' ? 'destructive' : 'primary'}
        onConfirm={() => {
          if (confirmWs) void updateStatus(confirmWs.workspace, confirmWs.nextStatus)
        }}
      />

      <ToastBanner message={message} onDismiss={dismiss} />
    </AdminShell>
  )
}
