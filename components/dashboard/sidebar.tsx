
'use client'

import {
  BarChart3,
  CalendarCheck,
  ChevronsUpDown,
  FolderKanban,
  LayoutGrid,
  ListChecks,
  Megaphone,
  ReceiptText,
  Settings,
  Users,
  UsersRound,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { getInitials, useDemoSession } from '@/lib/demo-session'
import { getPlan } from '@/lib/plans-data'
import { Logo } from './logo'

export type NavItem = {
  label: string
  icon: LucideIcon
  href?: string
  badge?: number
  highlight?: boolean
}

export const primaryNav: NavItem[] = [
  { label: 'Overview', icon: LayoutGrid, href: '/overview' },
  { label: 'Smart Action Center', icon: Zap, href: '/actions', badge: 4, highlight: true },
  { label: 'Clients & CRM', icon: UsersRound, href: '/clients' },
  { label: 'Projects', icon: FolderKanban, href: '/projects' },
  { label: 'Tasks', icon: ListChecks, href: '/tasks', badge: 11 },
  { label: 'Team', icon: Users, href: '/team' },
  { label: 'Invoices & Payments', icon: ReceiptText, href: '/invoices' },
  { label: 'Attendance & Leave', icon: CalendarCheck, href: '/attendance' },
  { label: 'Reports & Analytics', icon: BarChart3, href: '/reports' },
  { label: 'Announcements', icon: Megaphone, href: '/announcements' },
]

export const settingsNav: NavItem = {
  label: 'Settings',
  icon: Settings,
  href: '/settings',
}

type SidebarProps = {
  active: string
  onNavigate: (label: string) => void
  open: boolean
  onClose: () => void
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: NavItem
  active: boolean
  onClick: () => void
}) {
  const Icon = item.icon

  return (
    <Link
      href={item.href ?? '#'}
      onClick={(e) => {
        if (!item.href) e.preventDefault()
        onClick()
      }}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
        'focus-visible:outline-2 focus-visible:outline-offset-2',
        active
          ? 'bg-secondary text-primary'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-1/2 -left-3 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-opacity',
          active ? 'opacity-100' : 'opacity-0',
        )}
      />

      <Icon
        className={cn(
          'size-[18px] shrink-0 transition-colors',
          active
            ? 'text-primary'
            : 'text-muted-foreground group-hover:text-foreground',
        )}
        strokeWidth={1.75}
        aria-hidden="true"
      />

      <span className="truncate">{item.label}</span>

      {item.badge ? (
        <span
          className={cn(
            'ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-medium tabular-nums',
            item.highlight
              ? 'bg-gold text-foreground'
              : 'bg-muted text-muted-foreground',
            active && !item.highlight && 'bg-card text-primary',
          )}
        >
          {item.badge}
          <span className="sr-only"> items</span>
        </span>
      ) : null}
    </Link>
  )
}

export function Sidebar({
  active,
  onNavigate,
  open,
  onClose,
}: SidebarProps) {
  const session = useDemoSession()
  const plan = getPlan(session.planId)
  const workspaceInitials = getInitials(session.workspace)

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'fixed inset-0 z-40 bg-foreground/20 backdrop-blur-[2px] transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      <aside
        aria-label="Primary"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:h-dvh lg:w-[264px] lg:translate-x-0',
          open
            ? 'translate-x-0 shadow-(--shadow-lift)'
            : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/overview" onClick={onClose} className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2">
            <Logo />
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
            aria-label="Close navigation"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 pt-2 pb-3">
          <Link
            href="/settings"
            onClick={onClose}
            className="flex w-full items-center gap-3 rounded-xl border border-border px-3 py-2.5 text-left transition-colors hover:border-primary/30 hover:bg-secondary/50"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-gold-soft text-xs font-bold text-gold-foreground">
              {workspaceInitials}
            </span>

            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold text-foreground">
                {session.workspace}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {plan.name} plan · {plan.seats}
              </span>
            </span>

            <ChevronsUpDown
              className="ml-auto size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </Link>
        </div>

        <nav
          aria-label="Main navigation"
          className="scrollbar-thin flex-1 overflow-y-auto px-4 pb-4"
        >
          <p className="px-3 pt-3 pb-2 font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            Workspace
          </p>

          <ul className="flex flex-col gap-0.5">
            {primaryNav.map((item) => (
              <li key={item.label}>
                <NavButton
                  item={item}
                  active={active === item.label}
                  onClick={() => {
                    onNavigate(item.label)
                    onClose()
                  }}
                />
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-sidebar-border px-4 py-4">
          <NavButton
            item={settingsNav}
            active={active === settingsNav.label}
            onClick={() => {
              onNavigate(settingsNav.label)
              onClose()
            }}
          />

          <div className="mt-3 flex items-center gap-3 rounded-xl bg-muted px-3 py-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {session.initials}
            </span>

            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold text-foreground">
                {session.fullName}
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                {session.role}
              </span>
            </span>
          </div>
        </div>
      </aside>
    </>
  )
}
