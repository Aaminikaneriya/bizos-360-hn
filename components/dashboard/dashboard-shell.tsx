'use client'

import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { CommandSearch } from './command-search'
import { primaryNav, settingsNav, Sidebar } from './sidebar'
import { Topbar } from './topbar'

const allNav = [...primaryNav, settingsNav]

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  const active =
    allNav.find((item) =>
      item.href && (pathname === item.href || pathname.startsWith(`${item.href}/`)),
    )?.label ?? 'Overview'

  const [open, setOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <div className="flex min-h-dvh bg-background">
      <Sidebar
        active={active}
        onNavigate={() => {}}
        open={open}
        onClose={() => setOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar title={active} onMenu={() => setOpen(true)} onOpenSearch={() => setSearchOpen(true)} />

        <main
          id="main"
          className="flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-8"
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
            {children}
          </div>
        </main>
      </div>

      <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}
