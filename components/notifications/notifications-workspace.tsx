'use client'

import {
  Bell,
  Check,
  CheckCheck,
  Mail,
  MailCheck,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Panel } from '@/components/dashboard/panel'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_CATEGORY_LABELS,
  NOTIFICATION_PRIORITIES,
  PRIMARY_NOTIFICATION_CATEGORIES,
  type EmailLogItem,
  type NotificationCategory,
  type NotificationPreferences,
  type NotificationPriority,
  type NotificationRecord,
} from '@/lib/notifications-data'
import { cn } from '@/lib/utils'

type TabId = 'inbox' | 'preferences' | 'email-logs'

const priorityBadge: Record<NotificationPriority, string> = {
  critical: 'bg-destructive/10 text-destructive',
  high: 'bg-gold-soft text-gold-foreground',
  normal: 'bg-secondary text-primary',
  low: 'bg-muted text-muted-foreground',
}

const emailStatusBadge: Record<string, string> = {
  sent: 'bg-secondary text-primary',
  failed: 'bg-destructive/10 text-destructive',
  skipped: 'bg-muted text-muted-foreground',
  none: 'bg-muted text-muted-foreground',
}

export function NotificationsWorkspace() {
  const session = useSession()
  const isAdmin = ['Owner', 'Admin'].includes(session.membership?.role || '')

  const [tab, setTab] = useState<TabId>('inbox')
  const [items, setItems] = useState<NotificationRecord[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [prefs, setPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES)
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([])
  const [loading, setLoading] = useState(true)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [sendingTest, setSendingTest] = useState(false)
  const [connected, setConnected] = useState(false)

  const [q, setQ] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'all' | NotificationCategory>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | NotificationPriority>('all')
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all')

  const seenIdsRef = useRef<Set<string>>(new Set())
  const { message, notify, dismiss } = useToast()

  const loadInbox = useCallback(async () => {
    const params = new URLSearchParams({ limit: '50' })
    if (categoryFilter !== 'all') params.set('category', categoryFilter)
    if (priorityFilter !== 'all') params.set('priority', priorityFilter)
    if (readFilter !== 'all') params.set('read', readFilter)
    if (q.trim()) params.set('q', q.trim())

    const res = await apiFetch<{
      notifications: NotificationRecord[]
      unreadCount: number
    }>(`/api/notifications?${params.toString()}`)
    seenIdsRef.current = new Set(res.notifications.map((n) => n.id))
    setItems(res.notifications)
    setUnreadCount(res.unreadCount)
  }, [categoryFilter, priorityFilter, readFilter, q])

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let active = true
    const params = new URLSearchParams({ limit: '50' })
    if (categoryFilter !== 'all') params.set('category', categoryFilter)
    if (priorityFilter !== 'all') params.set('priority', priorityFilter)
    if (readFilter !== 'all') params.set('read', readFilter)
    if (q.trim()) params.set('q', q.trim())

    Promise.all([
      apiFetch<{ notifications: NotificationRecord[]; unreadCount: number }>(`/api/notifications?${params.toString()}`),
      apiFetch<{ preferences: NotificationPreferences }>('/api/notifications/preferences'),
      isAdmin ? apiFetch<{ logs: EmailLogItem[] }>('/api/notifications/email-logs') : Promise.resolve({ logs: [] }),
    ])
      .then(([notifRes, prefRes, logRes]) => {
        if (!active) return
        seenIdsRef.current = new Set(notifRes.notifications.map((n) => n.id))
        setItems(notifRes.notifications)
        setUnreadCount(notifRes.unreadCount)
        setPrefs(prefRes.preferences)
        setEmailLogs(logRes.logs)
      })
      .catch(() => null)
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, isAdmin, categoryFilter, priorityFilter, readFilter, q])

  // Real-time SSE stream with auto-reconnect and deduplication
  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let es: EventSource | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let disposed = false

    const connect = () => {
      if (disposed) return
      es = new EventSource('/api/notifications/stream')

      es.addEventListener('connected', (ev) => {
        setConnected(true)
        try {
          const payload = JSON.parse((ev as MessageEvent).data)
          if (typeof payload.unreadCount === 'number') setUnreadCount(payload.unreadCount)
        } catch {
          // ignore parse error
        }
      })

      es.addEventListener('heartbeat', (ev) => {
        setConnected(true)
        try {
          const payload = JSON.parse((ev as MessageEvent).data)
          if (typeof payload.unreadCount === 'number') setUnreadCount(payload.unreadCount)
        } catch {
          // ignore
        }
      })

      es.addEventListener('notifications', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as {
            items: NotificationRecord[]
            unreadCount: number
          }
          if (typeof payload.unreadCount === 'number') setUnreadCount(payload.unreadCount)
          const fresh = (payload.items || []).filter((n) => !seenIdsRef.current.has(n.id))
          if (fresh.length > 0) {
            for (const n of fresh) seenIdsRef.current.add(n.id)
            setItems((prev) => [...fresh, ...prev])
          }
        } catch {
          // ignore
        }
      })

      es.onerror = () => {
        setConnected(false)
        es?.close()
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 5000)
        }
      }
    }

    connect()

    return () => {
      disposed = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      es?.close()
    }
  }, [session.loading, session.authenticated, session.workspace?.id])

  async function toggleRead(item: NotificationRecord) {
    const nextRead = !item.read
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, read: nextRead } : x)))
    setUnreadCount((c) => Math.max(0, c + (nextRead ? -1 : 1)))
    try {
      await apiFetch(`/api/notifications/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ read: nextRead }),
      })
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update notification.')
      await loadInbox()
    }
  }

  async function deleteItem(id: string) {
    const target = items.find((x) => x.id === id)
    setItems((prev) => prev.filter((x) => x.id !== id))
    if (target && !target.read) setUnreadCount((c) => Math.max(0, c - 1))
    try {
      await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' })
      notify('Notification deleted.')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to delete notification.')
      await loadInbox()
    }
  }

  async function markAllRead() {
    setItems((prev) => prev.map((x) => ({ ...x, read: true })))
    setUnreadCount(0)
    try {
      await apiFetch('/api/notifications/read-all', { method: 'POST' })
      notify('All notifications marked as read.')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to mark all read.')
    }
  }

  async function savePreferences(next: NotificationPreferences) {
    setPrefs(next)
    setSavingPrefs(true)
    try {
      const res = await apiFetch<{ preferences: NotificationPreferences }>('/api/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify(next),
      })
      setPrefs(res.preferences)
      notify('Notification preferences saved.')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Failed to save preferences.')
    } finally {
      setSavingPrefs(false)
    }
  }

  async function sendTestEmail() {
    setSendingTest(true)
    try {
      const res = await apiFetch<{ result: { sent: boolean; message: string } }>('/api/notifications/test-email', {
        method: 'POST',
      })
      notify(res.result.message)
      if (isAdmin) {
        const logRes = await apiFetch<{ logs: EmailLogItem[] }>('/api/notifications/email-logs')
        setEmailLogs(logRes.logs)
      }
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Test email failed.')
    } finally {
      setSendingTest(false)
    }
  }

  const stats = useMemo(
    () => ({
      total: items.length,
      unread: unreadCount,
      sentEmails: emailLogs.filter((l) => l.status === 'sent').length,
      failedEmails: emailLogs.filter((l) => l.status === 'failed').length,
    }),
    [items.length, unreadCount, emailLogs],
  )

  return (
    <div className="flex flex-col gap-6">
      <ToastBanner message={message} onDismiss={dismiss} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            <span>Alerts &amp; Email Delivery</span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-normal normal-case',
                connected ? 'bg-secondary text-primary' : 'bg-muted text-muted-foreground',
              )}
            >
              {connected ? <Wifi className="size-3" aria-hidden="true" /> : <WifiOff className="size-3" aria-hidden="true" />}
              {connected ? 'Live stream connected' : 'Reconnecting…'}
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Notifications &amp; Email
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real-time in-app alerts, personal delivery preferences, and Resend email logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              <CheckCheck className="size-4 text-primary" aria-hidden="true" />
              Mark all read
            </button>
          ) : null}
          {isAdmin ? (
            <button
              type="button"
              disabled={sendingTest}
              onClick={sendTestEmail}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              <Send className="size-4" aria-hidden="true" />
              {sendingTest ? 'Sending…' : 'Send Test Email'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {[
          { id: 'inbox' as const, label: `Inbox (${stats.unread} unread)`, icon: Bell },
          { id: 'preferences' as const, label: 'Preferences', icon: Settings2 },
          ...(isAdmin ? [{ id: 'email-logs' as const, label: `Email Logs (${emailLogs.length})`, icon: Mail }] : []),
        ].map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors',
                tab === item.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </div>

      {tab === 'inbox' ? (
        <Panel title="Notification History" description="Filter by category, priority, or read state.">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search notifications…"
                className="h-10 w-full rounded-xl border border-border bg-background pr-3 pl-9 text-sm"
              />
            </div>

            <Select value={categoryFilter} onValueChange={(v) => v && setCategoryFilter(v as typeof categoryFilter)}>
              <SelectTrigger className="h-10 rounded-xl border-border bg-background">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {PRIMARY_NOTIFICATION_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {NOTIFICATION_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={priorityFilter} onValueChange={(v) => v && setPriorityFilter(v as typeof priorityFilter)}>
              <SelectTrigger className="h-10 rounded-xl border-border bg-background">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                {NOTIFICATION_PRIORITIES.map((p) => (
                  <SelectItem key={p} value={p} className="capitalize">
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex gap-2">
              <Select value={readFilter} onValueChange={(v) => v && setReadFilter(v as typeof readFilter)}>
                <SelectTrigger className="h-10 flex-1 rounded-xl border-border bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All status</SelectItem>
                  <SelectItem value="unread">Unread only</SelectItem>
                  <SelectItem value="read">Read only</SelectItem>
                </SelectContent>
              </Select>
              <button
                type="button"
                onClick={() => void loadInbox()}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-background hover:bg-muted"
                aria-label="Refresh notifications"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="space-y-2 py-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-12 text-center">
              <Bell className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-foreground">No notifications found</p>
              <p className="mt-1 text-xs text-muted-foreground">You are completely caught up.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((n) => (
                <li
                  key={n.id}
                  className={cn(
                    'flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start sm:justify-between',
                    !n.read && 'rounded-xl bg-secondary/25 px-3',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read ? <span className="size-2 rounded-full bg-gold" aria-hidden="true" /> : null}
                      <Link href={n.href || '/overview'} className="text-sm font-semibold text-foreground hover:text-primary hover:underline">
                        {n.title}
                      </Link>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {NOTIFICATION_CATEGORY_LABELS[n.category] || n.category}
                      </span>
                      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize', priorityBadge[n.priority] || priorityBadge.normal)}>
                        {n.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{n.detail}</p>
                    <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                      {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                      {n.emailStatus !== 'none' ? ` · Email: ${n.emailStatus}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleRead(n)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium hover:bg-muted"
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                      {n.read ? 'Mark unread' : 'Mark read'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(n.id)}
                      className="inline-flex h-8 items-center rounded-lg border border-border bg-card p-1.5 text-destructive hover:bg-destructive/10"
                      aria-label="Delete notification"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : null}

      {tab === 'preferences' ? (
        <Panel title="Notification Preferences" description="Control which channels and event categories notify you.">
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background p-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">In-App Notifications</p>
                  <p className="text-xs text-muted-foreground">Real-time bell badge and notification history</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.inAppEnabled}
                  disabled={savingPrefs}
                  onChange={(e) => savePreferences({ ...prefs, inAppEnabled: e.target.checked })}
                  className="size-4 accent-primary"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background p-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Email Notifications</p>
                  <p className="text-xs text-muted-foreground">Deliver important alerts to your inbox via Resend</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.emailEnabled}
                  disabled={savingPrefs}
                  onChange={(e) => savePreferences({ ...prefs, emailEnabled: e.target.checked })}
                  className="size-4 accent-primary"
                />
              </label>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                Categories
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {PRIMARY_NOTIFICATION_CATEGORIES.map((cat) => (
                  <label
                    key={cat}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm"
                  >
                    <span className="font-medium text-foreground">{NOTIFICATION_CATEGORY_LABELS[cat]}</span>
                    <input
                      type="checkbox"
                      checked={prefs.categories[cat]}
                      disabled={savingPrefs}
                      onChange={(e) =>
                        savePreferences({
                          ...prefs,
                          categories: { ...prefs.categories, [cat]: e.target.checked },
                        })
                      }
                      className="size-4 accent-primary"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </Panel>
      ) : null}

      {tab === 'email-logs' && isAdmin ? (
        <Panel
          title="Resend Email Delivery Logs"
          description={`Sent: ${stats.sentEmails} · Failed: ${stats.failedEmails}`}
        >
          {emailLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground">
              <MailCheck className="mb-2 size-8 text-muted-foreground" aria-hidden="true" />
              No email delivery records logged yet. Click &ldquo;Send Test Email&rdquo; above to verify Resend.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2.5">Recipient</th>
                    <th className="py-2.5">Subject</th>
                    <th className="py-2.5">Event</th>
                    <th className="py-2.5">Status</th>
                    <th className="py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {emailLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 font-mono">{l.to}</td>
                      <td className="py-2.5 font-medium text-foreground">{l.subject}</td>
                      <td className="py-2.5 text-muted-foreground">{l.eventType}</td>
                      <td className="py-2.5">
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize', emailStatusBadge[l.status] || emailStatusBadge.none)} title={l.error}>
                          {l.status}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-muted-foreground">
                        {l.createdAt ? new Date(l.createdAt).toLocaleString() : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : null}
    </div>
  )
}
