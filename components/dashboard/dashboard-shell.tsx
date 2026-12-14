'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useSession } from '@/lib/client/session'
import { CommandSearch } from './command-search'
import { primaryNav, settingsNav, Sidebar } from './sidebar'
import { Topbar } from './topbar'

const allNav = [...primaryNav, settingsNav]

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const session = useSession()

  const active =
    allNav.find((item) =>
      item.href && (pathname === item.href || pathname.startsWith(`${item.href}/`)),
    )?.label ?? 'Overview'

  const [open, setOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    if (session.loading) return
    if (!session.authenticated) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`)
    } else if (session.user && !session.user.emailVerified) {
      router.replace(`/verify-email?email=${encodeURIComponent(session.user.email)}`)
    } else if (
      session.workspace?.onboardingCompleted === false &&
      (session.membership?.role === 'Owner' || session.membership?.role === 'Admin')
    ) {
      router.replace('/onboarding')
    }
  }, [session.loading, session.authenticated, session.user, session.workspace, session.membership, pathname, router])

  return (
    <div className="flex min-h-dvh bg-background">
      <Sidebar active={active} onNavigate={() => {}} open={open} onClose={() => setOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar title={active} onMenu={() => setOpen(true)} onOpenSearch={() => setSearchOpen(true)} />

        <main id="main" className="flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
            {session.loading ? (
              <div className="flex flex-col gap-4 py-8">
                <div className="h-8 w-56 animate-pulse rounded-xl bg-muted" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
                  ))}
                </div>
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>

      <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}
