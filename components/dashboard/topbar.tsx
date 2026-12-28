'use client'

import { Bell, Check, ChevronDown, CircleHelp, ExternalLink, LogOut, Menu, Search, Settings, Users, Zap } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { apiFetch } from '@/lib/client/api'
import { logoutSession, useSession } from '@/lib/client/session'
import { getPlan } from '@/lib/plans-data'
import { cn } from '@/lib/utils'

type TopbarProps = {
  title: string
  onMenu: () => void
  onOpenSearch: () => void
}

type NotificationItem = {
  id: string
  title: string
  detail: string
  href?: string
  targetHref?: string
  dueLabel?: string
  createdAt?: string
  read: boolean
}

export function Topbar({ title, onMenu, onOpenSearch }: TopbarProps) {
  const router = useRouter()
  const session = useSession()
  const plan = getPlan(session.subscription?.planId)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const seenIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!session.authenticated) return
    let active = true
    apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications?limit=6')
      .then((res) => {
        if (!active) return
        seenIdsRef.current = new Set(res.notifications.map((n) => n.id))
        setNotifications(res.notifications)
        setUnreadCount(res.unreadCount)
      })
      .catch(() => null)
    return () => {
      active = false
    }
  }, [session.authenticated, session.workspace?.id])

  // Real-time SSE notifications with reconnect and deduplication
  useEffect(() => {
    if (!session.authenticated) return
    let es: EventSource | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    let disposed = false

    const connect = () => {
      if (disposed) return
      es = new EventSource('/api/notifications/stream')
      es.addEventListener('connected', (ev) => {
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
            items: NotificationItem[]
            unreadCount: number
          }
          if (typeof payload.unreadCount === 'number') setUnreadCount(payload.unreadCount)
          const fresh = (payload.items || []).filter((n) => !seenIdsRef.current.has(n.id))
          if (fresh.length > 0) {
            for (const n of fresh) seenIdsRef.current.add(n.id)
            setNotifications((prev) => [...fresh, ...prev].slice(0, 8))
          }
        } catch {
          // ignore
        }
      })
      es.onerror = () => {
        es?.close()
        if (!disposed) timer = setTimeout(connect, 8000)
      }
    }

    connect()
    return () => {
      disposed = true
      if (timer) clearTimeout(timer)
      es?.close()
    }
  }, [session.authenticated, session.workspace?.id])

  async function markAllRead() {
    setNotifications((list) => list.map((n) => ({ ...n, read: true })))
    setUnreadCount(0)
    await apiFetch('/api/notifications/read-all', { method: 'POST' }).catch(() => null)
  }

  async function handleSignOut() {
    await logoutSession()
    router.push('/login?signedOut=1')
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-card/85 px-4 backdrop-blur-md md:px-6 lg:px-8">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open navigation"
        className="flex size-10 items-center justify-center rounded-lg text-foreground hover:bg-muted lg:hidden"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>

      <div className="flex min-w-0 flex-col">
        <p className="hidden font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase sm:block">
          {session.workspace?.name || 'BizOS 360'}
        </p>
        <h1 className="truncate text-base font-semibold tracking-tight text-foreground md:text-lg">{title}</h1>
      </div>

      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Open global search"
          className="relative hidden h-10 w-64 items-center rounded-lg border border-border bg-background pr-12 pl-9 text-left text-sm text-muted-foreground transition-all hover:border-primary/40 hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 md:flex lg:w-72"
        >
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="truncate">Search clients, projects, invoices…</span>
          <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search"
          className="flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
        >
          <Search className="size-[18px]" aria-hidden="true" />
        </button>

        <Popover>
          <PopoverTrigger
            aria-label={`Notifications, ${unreadCount} unread`}
            className="relative flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Bell className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
            {unreadCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 font-mono text-[10px] font-bold text-foreground ring-2 ring-card tabular-nums"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            ) : null}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 gap-0 rounded-xl p-0">
            <PopoverHeader className="flex-row items-center justify-between border-b border-border px-4 py-3">
              <PopoverTitle className="text-sm font-semibold text-foreground">Notifications</PopoverTitle>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Check className="size-3" aria-hidden="true" />
                  Mark all read
                </button>
              ) : null}
            </PopoverHeader>
            <ul className="divide-y divide-border">
              {notifications.length === 0 ? (
                <li className="px-4 py-6 text-center text-xs text-muted-foreground">No workspace alerts right now.</li>
              ) : (
                notifications.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={n.href || n.targetHref || '/notifications'}
                      onClick={() => {
                        if (!n.read) setUnreadCount((c) => Math.max(0, c - 1))
                        setNotifications((list) => list.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
                        void apiFetch(`/api/notifications/${n.id}`, { method: 'PATCH', body: JSON.stringify({ read: true }) }).catch(() => null)
                      }}
                      className={cn('flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-muted/60', !n.read && 'bg-secondary/30')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-foreground">{n.title}</span>
                        {!n.read ? <span className="size-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" /> : null}
                      </div>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{n.detail}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {n.createdAt ? new Date(n.createdAt).toLocaleString() : n.dueLabel || 'Just now'}
                      </span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
            <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
              <Link href="/notifications" className="text-xs font-semibold text-primary hover:underline">
                View all notifications →
              </Link>
              <Link href="/actions" className="text-[11px] font-medium text-muted-foreground hover:text-foreground">
                Action Center
              </Link>
            </div>
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger
            aria-label="Help center"
            className="hidden size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 sm:flex"
          >
            <CircleHelp className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 rounded-xl p-4">
            <PopoverHeader>
              <PopoverTitle className="text-sm font-semibold text-foreground">Quick Tips &amp; Shortcuts</PopoverTitle>
            </PopoverHeader>
            <ul className="mt-1 flex flex-col gap-2 text-xs text-muted-foreground">
              <li className="flex items-center justify-between">
                <span>Global quick search</span>
                <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">⌘K</kbd>
              </li>
              <li className="flex items-center justify-between">
                <span>Triage priority alerts</span>
                <Link href="/actions" className="font-medium text-primary hover:underline">
                  Action Center
                </Link>
              </li>
              <li className="flex items-center justify-between">
                <span>Compare SaaS plans</span>
                <Link href="/pricing" className="font-medium text-primary hover:underline">
                  Pricing
                </Link>
              </li>
              <li className="flex items-center justify-between">
                <span>Locale &amp; currency</span>
                <Link href="/settings" className="font-medium text-primary hover:underline">
                  Settings
                </Link>
              </li>
            </ul>
          </PopoverContent>
        </Popover>

        <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-border sm:block" />

        <DropdownMenu>
          <DropdownMenuTrigger
            className="flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
            aria-label={`Account menu for ${session.user?.name || 'User'}`}
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary ring-1 ring-primary/15">
              {session.user?.initials || 'AO'}
            </span>
            <span className="hidden flex-col text-left leading-tight xl:flex">
              <span className="text-[13px] font-semibold text-foreground">{session.user?.name || 'Loading…'}</span>
              <span className="text-[11px] text-muted-foreground">{session.membership?.role || 'Member'}</span>
            </span>
            <ChevronDown className="hidden size-4 text-muted-foreground xl:block" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex flex-col gap-0.5 py-1.5">
                <span className="truncate text-xs font-semibold text-foreground">{session.user?.name || 'User'}</span>
                <span className="truncate font-mono text-[10px] font-normal text-muted-foreground">{session.user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuItem render={<Link href="/actions" />}>
                <Zap aria-hidden="true" />
                Smart Action Center
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/team" />}>
                <Users aria-hidden="true" />
                Team &amp; Capacity
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/settings" />}>
                <Settings aria-hidden="true" />
                Workspace Settings
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/" />}>
                <ExternalLink aria-hidden="true" />
                Public Website
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <div className="flex items-center justify-between px-2 py-1.5 text-[11px] text-muted-foreground">
              <span>{plan.name} plan</span>
              <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                {session.membership?.role || 'Member'}
              </span>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
              <LogOut aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
