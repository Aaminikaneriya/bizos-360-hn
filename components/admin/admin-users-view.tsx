'use client'

import { CheckCircle2, Clock, Eye, Search, ShieldBan, UserCheck, UserX } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminShell } from '@/components/admin/admin-shell'
import { AdminConfirmDialog } from '@/components/admin/confirm-dialog'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { AdminUser, AdminUserStatus } from '@/lib/admin-data'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const statusBadge: Record<AdminUserStatus, string> = {
  active: 'bg-secondary text-primary',
  suspended: 'bg-gold-soft text-gold-foreground',
  deactivated: 'bg-destructive/10 text-destructive',
}

export function AdminUsersView() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | AdminUserStatus>('all')
  const [verifiedFilter, setVerifiedFilter] = useState<'all' | 'verified' | 'unverified'>('all')
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [pendingAction, setPendingAction] = useState<{
    user: AdminUser
    nextStatus: AdminUserStatus
  } | null>(null)
  const { message, notify, dismiss } = useToast()

  useEffect(() => {
    let active = true
    apiFetch<{ users: AdminUser[] }>('/api/admin/users')
      .then((res) => {
        if (active) setUsers(res.users)
      })
      .catch((err) => {
        if (active) notify(err instanceof ApiClientError ? err.message : 'Unable to load users.')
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
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false
      if (verifiedFilter === 'verified' && !u.emailVerified) return false
      if (verifiedFilter === 'unverified' && u.emailVerified) return false
      if (!q) return true
      return `${u.name} ${u.email} ${u.workspaceName} ${u.country}`.toLowerCase().includes(q)
    })
  }, [users, query, statusFilter, verifiedFilter])

  async function applyStatusChange(user: AdminUser, nextStatus: AdminUserStatus) {
    try {
      await apiFetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u)))
      if (selectedUser?.id === user.id) {
        setSelectedUser((prev) => (prev ? { ...prev, status: nextStatus } : null))
      }
      notify(`${user.name} account updated to ${nextStatus}`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update user status.')
    }
  }

  return (
    <AdminShell title="Users Management" subtitle="Inspect registered platform users, email verification and account status.">
      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <label htmlFor="admin-users-search" className="sr-only">
              Search users
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="admin-users-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by user name, email, workspace or country…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'verified', 'unverified'] as const).map((vf) => (
              <button
                key={vf}
                type="button"
                onClick={() => setVerifiedFilter(vf)}
                className={cn(
                  'h-9 rounded-lg border px-3 text-xs font-medium capitalize transition-colors',
                  verifiedFilter === vf
                    ? 'border-primary/30 bg-secondary text-primary'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {vf === 'all' ? 'All verification' : vf}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'active', 'suspended', 'deactivated'] as const).map((st) => (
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
              {st === 'all' ? `All users (${users.length})` : st}
            </button>
          ))}
        </div>
      </section>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading registered users…</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">No users match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">User</th>
                  <th className="px-4 py-3.5 font-semibold">Workspace &amp; Role</th>
                  <th className="px-4 py-3.5 font-semibold">Verification</th>
                  <th className="px-4 py-3.5 font-semibold">Registered</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((usr) => (
                  <tr key={usr.id} className="transition-colors hover:bg-muted/25">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                          {usr.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{usr.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{usr.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-foreground">{usr.workspaceName}</p>
                      <p className="text-xs text-muted-foreground">{usr.workspaceRole} · {usr.country}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          usr.emailVerified ? 'bg-secondary text-primary' : 'bg-gold-soft text-gold-foreground',
                        )}
                      >
                        {usr.emailVerified ? <CheckCircle2 className="size-3" /> : <Clock className="size-3" />}
                        {usr.emailVerified ? 'Verified' : 'Pending'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground tabular-nums">{usr.registeredAt}</td>
                    <td className="px-4 py-3.5">
                      <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize', statusBadge[usr.status])}>
                        {usr.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedUser(usr)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <Eye className="size-3.5" />
                          Details
                        </button>
                        {usr.status !== 'active' ? (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ user: usr, nextStatus: 'active' })}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-secondary px-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                          >
                            <UserCheck className="size-3.5" />
                            Activate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ user: usr, nextStatus: 'suspended' })}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-gold-foreground hover:bg-gold-soft"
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

      <Sheet open={Boolean(selectedUser)} onOpenChange={(open) => !open && setSelectedUser(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selectedUser ? (
            <div className="flex flex-col gap-5 p-6">
              <SheetHeader className="p-0 text-left">
                <div className="flex items-center gap-3">
                  <span className="flex size-11 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-primary">
                    {selectedUser.initials}
                  </span>
                  <div>
                    <SheetTitle className="text-lg font-semibold">{selectedUser.name}</SheetTitle>
                    <SheetDescription>{selectedUser.email}</SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-background p-4 text-xs">
                <div>
                  <dt className="text-muted-foreground">Account Status</dt>
                  <dd className="mt-1 font-semibold capitalize text-foreground">{selectedUser.status}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Email Verification</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {selectedUser.emailVerified ? 'Verified' : 'Unverified'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Workspace</dt>
                  <dd className="mt-1 font-semibold text-foreground">{selectedUser.workspaceName}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Role</dt>
                  <dd className="mt-1 font-semibold text-foreground">{selectedUser.workspaceRole}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Registered</dt>
                  <dd className="mt-1 font-mono text-foreground">{selectedUser.registeredAt}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Last Active</dt>
                  <dd className="mt-1 font-mono text-foreground">{selectedUser.lastActiveAt}</dd>
                </div>
              </dl>

              <div className="flex flex-col gap-2 border-t border-border pt-4">
                <p className="text-xs font-semibold text-foreground">Account Controls</p>
                <div className="flex flex-wrap gap-2">
                  {selectedUser.status !== 'active' ? (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ user: selectedUser, nextStatus: 'active' })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                      <UserCheck className="size-3.5" />
                      Activate User
                    </button>
                  ) : null}
                  {selectedUser.status !== 'suspended' ? (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ user: selectedUser, nextStatus: 'suspended' })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gold/40 bg-gold-soft px-3.5 text-xs font-semibold text-gold-foreground hover:bg-gold/20"
                    >
                      <ShieldBan className="size-3.5" />
                      Suspend User
                    </button>
                  ) : null}
                  {selectedUser.status !== 'deactivated' ? (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ user: selectedUser, nextStatus: 'deactivated' })}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 text-xs font-semibold text-destructive hover:bg-destructive hover:text-white"
                    >
                      <UserX className="size-3.5" />
                      Deactivate
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <AdminConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={
          pendingAction?.nextStatus === 'active'
            ? `Activate ${pendingAction.user.name}?`
            : pendingAction?.nextStatus === 'suspended'
              ? `Suspend ${pendingAction?.user.name}?`
              : `Deactivate ${pendingAction?.user.name}?`
        }
        description={
          pendingAction?.nextStatus === 'active'
            ? 'This will restore sign-in and workspace access for this user.'
            : `Confirm changing ${pendingAction?.user.email} status to "${pendingAction?.nextStatus}".`
        }
        confirmLabel={
          pendingAction?.nextStatus === 'active'
            ? 'Confirm Activate'
            : pendingAction?.nextStatus === 'suspended'
              ? 'Confirm Suspend'
              : 'Confirm Deactivate'
        }
        tone={pendingAction?.nextStatus === 'active' ? 'primary' : 'destructive'}
        onConfirm={() => {
          if (pendingAction) void applyStatusChange(pendingAction.user, pendingAction.nextStatus)
        }}
      />

      <ToastBanner message={message} onDismiss={dismiss} />
    </AdminShell>
  )
}
