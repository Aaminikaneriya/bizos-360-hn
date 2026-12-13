'use client'

import { Bell, Check, ChevronDown, CircleHelp, ExternalLink, LogOut, Menu, Search, Settings, Users, Zap } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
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
import { signOutDemoSession, useDemoSession } from '@/lib/demo-session'
import { getPlan } from '@/lib/plans-data'
import { cn } from '@/lib/utils'

type TopbarProps = {
  title: string
  onMenu: () => void
  onOpenSearch: () => void
}

const initialNotifications = [
  {
    id: 'n1',
    title: 'Brightwater Health paid $18,400',
    detail: 'INV-2418 settled via wire transfer',
    time: '12 min ago',
    href: '/invoices',
    unread: true,
  },
  {
    id: 'n2',
    title: 'Atlas Rebrand milestone slipped',
    detail: '6 downstream tasks awaiting client approval',
    time: '2 h ago',
    href: '/projects/atlas-rebrand',
    unread: true,
  },
  {
    id: 'n3',
    title: '5 leave requests awaiting review',
    detail: 'Dec 21 – Jan 2 delivery coverage check',
    time: 'Yesterday',
    href: '/attendance',
    unread: true,
  },
]

export function Topbar({ title, onMenu, onOpenSearch }: TopbarProps) {
  const router = useRouter()
  const session = useDemoSession()
  const plan = getPlan(session.planId)
  const [notifications, setNotifications] = useState(initialNotifications)
  const unreadCount = notifications.filter((n) => n.unread).length

  function handleSignOut() {
    signOutDemoSession()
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
          {session.workspace}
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
              <span aria-hidden="true" className="absolute top-2.5 right-2.5 size-2 rounded-full bg-gold ring-2 ring-card" />
            ) : null}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 gap-0 rounded-xl p-0">
            <PopoverHeader className="flex-row items-center justify-between border-b border-border px-4 py-3">
              <PopoverTitle className="text-sm font-semibold text-foreground">Notifications</PopoverTitle>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setNotifications((list) => list.map((n) => ({ ...n, unread: false })))}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Check className="size-3" aria-hidden="true" />
                  Mark all read
                </button>
              ) : null}
            </PopoverHeader>
            <ul className="divide-y divide-border">
              {notifications.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => setNotifications((list) => list.map((x) => (x.id === n.id ? { ...x, unread: false } : x)))}
                    className={cn('flex flex-col gap-0.5 px-4 py-3 transition-colors hover:bg-muted/60', n.unread && 'bg-secondary/30')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-foreground">{n.title}</span>
                      {n.unread ? <span className="size-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" /> : null}
                    </div>
                    <span className="text-xs text-muted-foreground">{n.detail}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{n.time}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="border-t border-border px-4 py-2.5">
              <Link href="/actions" className="text-xs font-semibold text-primary hover:underline">
                Open Smart Action Center →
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
            aria-label={`Account menu for ${session.fullName}`}
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary ring-1 ring-primary/15">
              {session.initials}
            </span>
            <span className="hidden flex-col text-left leading-tight xl:flex">
              <span className="text-[13px] font-semibold text-foreground">{session.fullName}</span>
              <span className="text-[11px] text-muted-foreground">{session.role}</span>
            </span>
            <ChevronDown className="hidden size-4 text-muted-foreground xl:block" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex flex-col gap-0.5 py-1.5">
                <span className="truncate text-xs font-semibold text-foreground">{session.fullName}</span>
                <span className="truncate font-mono text-[10px] font-normal text-muted-foreground">{session.email}</span>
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
                {session.signedIn ? 'Demo active' : 'Guest view'}
              </span>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
              <LogOut aria-hidden="true" />
              {session.signedIn ? 'Sign out' : 'Sign in'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
