
'use client'

import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { primaryNav, Sidebar } from './sidebar'
import { Topbar } from './topbar'

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  const routeLabel =
    primaryNav.find((item) =>
      item.href === '/'
        ? pathname === '/'
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    )?.label ?? 'Overview'

  const [selected, setSelected] = useState<{
    path: string
    label: string
  } | null>(null)

  const active =
    selected?.path === pathname ? selected.label : routeLabel

  const [open, setOpen] = useState(false)

  return (
    <div className="flex min-h-dvh bg-background">
      <Sidebar
        active={active}
        onNavigate={(label) => setSelected({ path: pathname, label })}
        open={open}
        onClose={() => setOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar title={active} onMenu={() => setOpen(true)} />

        <main
          id="main"
          className="flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-8"
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
