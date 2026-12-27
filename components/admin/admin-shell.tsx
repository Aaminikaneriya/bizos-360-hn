'use client'

import {
  Activity,
  Building2,
  CreditCard,
  Inbox,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { LogoMark } from '@/components/dashboard/logo'
import { apiFetch } from '@/lib/client/api'
import { cn } from '@/lib/utils'

export type AdminNavItem = {
  label: string
  href: string
  icon: LucideIcon
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Users', href: '/admin/users', icon: Users },
  { label: 'Workspaces', href: '/admin/workspaces', icon: Building2 },
  { label: 'Plans & Subscriptions', href: '/admin/plans', icon: Layers },
  { label: 'Payments', href: '/admin/payments', icon: CreditCard },
  { label: 'Support Tickets', href: '/admin/tickets', icon: LifeBuoy },
  { label: 'Contact Inquiries', href: '/admin/inquiries', icon: Inbox },
  { label: 'Activity Logs', href: '/admin/logs', icon: Activity },
  { label: 'Settings', href: '/admin/settings', icon: Settings },
]

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sessionReady, setSessionReady] = useState(false)
  const [adminIdentity, setAdminIdentity] = useState<{ name: string; email: string }>({
    name: 'Platform Owner',
    email: 'owner@bizos360.com',
  })

  useEffect(() => {
    let active = true
    apiFetch<{ authenticated: boolean; admin: { name: string; email: string } }>('/api/admin/auth/me')
      .then((res) => {
        if (!active) return
        if (!res.authenticated) {
          router.replace('/admin')
          return
        }
        setAdminIdentity({ name: res.admin.name, email: res.admin.email })
        setSessionReady(true)
      })
      .catch(() => {
        if (active) router.replace('/admin')
      })
    return () => {
      active = false
    }
  }, [router])

  async function handleLogout() {
    await apiFetch('/api/admin/auth/logout', { method: 'POST' }).catch(() => null)
    router.push('/admin')
    router.refresh()
  }

  if (!sessionReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Verifying Super Admin session…
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-[1px] lg:hidden"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <aside
        aria-label="Super Admin navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[256px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          <Link href="/admin/dashboard" className="flex items-center gap-2.5">
            <LogoMark className="size-8" />
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-bold tracking-tight text-foreground">
                BizOS <span className="text-gold">360</span>
              </span>
              <span className="font-mono text-[10px] font-semibold tracking-wider text-primary uppercase">
                Super Admin
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
          <ul className="flex flex-col gap-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors',
                      active
                        ? 'bg-secondary font-semibold text-primary'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                    )}
                  >
                    <Icon className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} strokeWidth={1.8} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <div className="mb-2.5 flex items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <ShieldCheck className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">{adminIdentity.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{adminIdentity.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="size-4 shrink-0" />
            <span>Sign out of Admin</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-card/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[17px] font-semibold tracking-tight text-foreground">{title}</h1>
              {subtitle ? <p className="hidden truncate text-xs text-muted-foreground sm:block">{subtitle}</p> : null}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-primary/25 bg-secondary px-3 py-1 text-[11px] font-semibold text-primary sm:inline-flex">
              Protected Console
            </span>
            <Link
              href="/"
              className="hidden h-9 items-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:inline-flex"
            >
              Public Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
