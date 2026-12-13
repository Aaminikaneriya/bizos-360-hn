'use client'

import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  FolderKanban,
  LayoutGrid,
  ListChecks,
  Megaphone,
  ReceiptText,
  Search,
  Settings,
  Users,
  UsersRound,
  Zap,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { initialClients } from '@/lib/crm-data'
import { seedProjects } from '@/lib/projects-data'
import { createSeedTasks, members } from '@/lib/tasks-data'
import { cn } from '@/lib/utils'

type SearchEntry = {
  id: string
  group: 'Pages' | 'Clients' | 'Projects' | 'Tasks' | 'Team'
  title: string
  subtitle: string
  href: string
  icon: typeof LayoutGrid
}

const pageEntries: SearchEntry[] = [
  { id: 'pg-overview', group: 'Pages', title: 'Overview', subtitle: 'Executive summary & metrics', href: '/overview', icon: LayoutGrid },
  { id: 'pg-actions', group: 'Pages', title: 'Smart Action Center', subtitle: 'Priority alerts & approvals', href: '/actions', icon: Zap },
  { id: 'pg-clients', group: 'Pages', title: 'Clients & CRM', subtitle: 'Accounts, leads & follow-ups', href: '/clients', icon: UsersRound },
  { id: 'pg-projects', group: 'Pages', title: 'Projects', subtitle: 'Delivery portfolio & milestones', href: '/projects', icon: FolderKanban },
  { id: 'pg-tasks', group: 'Pages', title: 'Tasks', subtitle: 'List, Kanban & Calendar', href: '/tasks', icon: ListChecks },
  { id: 'pg-team', group: 'Pages', title: 'Team', subtitle: 'Directory, roles & capacity', href: '/team', icon: Users },
  { id: 'pg-invoices', group: 'Pages', title: 'Invoices & Payments', subtitle: 'Billing ledger & collections', href: '/invoices', icon: ReceiptText },
  { id: 'pg-attendance', group: 'Pages', title: 'Attendance & Leave', subtitle: 'Availability & time-off requests', href: '/attendance', icon: CalendarCheck },
  { id: 'pg-reports', group: 'Pages', title: 'Reports & Analytics', subtitle: 'Financial & delivery insights', href: '/reports', icon: BarChart3 },
  { id: 'pg-announcements', group: 'Pages', title: 'Announcements', subtitle: 'Company updates & notices', href: '/announcements', icon: Megaphone },
  { id: 'pg-settings', group: 'Pages', title: 'Settings', subtitle: 'Workspace, localization & preferences', href: '/settings', icon: Settings },
]

export function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const [query, setQuery] = useState('')

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  const entries = useMemo<SearchEntry[]>(() => {
    const clientItems: SearchEntry[] = initialClients.slice(0, 8).map((c) => ({
      id: `cl-${c.id}`,
      group: 'Clients',
      title: c.company,
      subtitle: `${c.name} · ${c.status}`,
      href: '/clients',
      icon: UsersRound,
    }))
    const projectItems: SearchEntry[] = seedProjects.map((p) => ({
      id: `pr-${p.id}`,
      group: 'Projects',
      title: p.name,
      subtitle: `${p.code} · ${p.progress}% complete`,
      href: `/projects/${p.id}`,
      icon: FolderKanban,
    }))
    const taskItems: SearchEntry[] = createSeedTasks(new Date())
      .slice(0, 8)
      .map((t) => ({
        id: `tk-${t.id}`,
        group: 'Tasks',
        title: t.title,
        subtitle: `${t.key} · ${t.project}`,
        href: '/tasks',
        icon: ListChecks,
      }))
    const teamItems: SearchEntry[] = members.map((m) => ({
      id: `tm-${m.id}`,
      group: 'Team',
      title: m.name,
      subtitle: m.role,
      href: '/team',
      icon: Users,
    }))
    return [...pageEntries, ...clientItems, ...projectItems, ...taskItems, ...teamItems]
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return pageEntries.slice(0, 7)
    return entries.filter((e) => `${e.title} ${e.subtitle} ${e.group}`.toLowerCase().includes(q)).slice(0, 12)
  }, [entries, query])

  function navigate(href: string) {
    onOpenChange(false)
    setQuery('')
    router.push(href)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) setQuery('')
      }}
    >
      <DialogContent showCloseButton={false} className="gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-xl">
        <DialogHeader className="sr-only">
          <DialogTitle>Search BizOS 360</DialogTitle>
          <DialogDescription>Jump to any module, client, project, task or team member.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) {
                e.preventDefault()
                navigate(results[0].href)
              }
            }}
            placeholder="Jump to page, client, project, task or teammate…"
            className="h-12 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">ESC</kbd>
        </div>
        <div className="scrollbar-thin max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">No matching records found.</p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {results.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => navigate(item.href)}
                      className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-secondary/60 focus-visible:bg-secondary/60 focus-visible:outline-none"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground group-hover:border-primary/25 group-hover:text-primary">
                        <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-semibold text-foreground">{item.title}</span>
                        <span className="truncate text-xs text-muted-foreground">{item.subtitle}</span>
                      </span>
                      <span
                        className={cn(
                          'rounded-md bg-muted px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground',
                        )}
                      >
                        {item.group}
                      </span>
                      <ArrowRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
