'use client'

import { Bell, ChevronDown, CircleHelp, Menu, Search } from 'lucide-react'
import { currentUser } from '@/lib/dashboard-data'

type TopbarProps = {
  title: string
  onMenu: () => void
}

function IconButton({
  label,
  children,
  dot,
}: {
  label: string
  children: React.ReactNode
  dot?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="relative flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {children}
      {dot ? (
        <span aria-hidden="true" className="absolute top-2.5 right-2.5 size-2 rounded-full bg-gold ring-2 ring-card" />
      ) : null}
    </button>
  )
}

export function Topbar({ title, onMenu }: TopbarProps) {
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
          Dashboard
        </p>
        <h1 className="truncate text-base font-semibold tracking-tight text-foreground md:text-lg">{title}</h1>
      </div>

      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <form role="search" className="relative hidden md:block" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="global-search" className="sr-only">
            Search clients, projects, invoices
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="global-search"
            type="search"
            placeholder="Search clients, projects, invoices…"
            className="h-10 w-64 rounded-lg border border-border bg-background pr-12 pl-9 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:w-80 focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none lg:w-72"
          />
          <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </form>

        <span className="md:hidden">
          <IconButton label="Search">
            <Search className="size-[18px]" aria-hidden="true" />
          </IconButton>
        </span>
        <IconButton label="Notifications, 3 unread" dot>
          <Bell className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </IconButton>
        <span className="hidden sm:block">
          <IconButton label="Help center">
            <CircleHelp className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
        </span>

        <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-border sm:block" />

        <button
          type="button"
          className="flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
          aria-label={`Account menu for ${currentUser.fullName}`}
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary ring-1 ring-primary/15">
            {currentUser.initials}
          </span>
          <span className="hidden flex-col text-left leading-tight xl:flex">
            <span className="text-[13px] font-semibold text-foreground">{currentUser.fullName}</span>
            <span className="text-[11px] text-muted-foreground">{currentUser.role}</span>
          </span>
          <ChevronDown className="hidden size-4 text-muted-foreground xl:block" aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}
