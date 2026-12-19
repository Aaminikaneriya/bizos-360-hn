'use client'

import { ArrowRight, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Logo } from '@/components/dashboard/logo'
import { cn } from '@/lib/utils'

const navLinks = [
  { label: 'Features', href: '#features' },
  { label: 'Solutions', href: '#solutions' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
]

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <header
      className={cn(
        'sticky top-0 z-50 transition-all duration-300',
        scrolled || menuOpen
          ? 'border-b border-border bg-card/95 shadow-(--shadow-card) backdrop-blur-md'
          : 'border-b border-transparent bg-background/80 backdrop-blur-sm',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:h-[70px] lg:px-8">
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Logo />
        </Link>

        <nav aria-label="Landing navigation" className="hidden items-center gap-0.5 lg:flex">
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
          <Link
            href="/pricing"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
          >
            Compare Plans
          </Link>
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-all hover:border-primary/30 hover:bg-secondary/50"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="group inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4.5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:bg-primary/90 hover:shadow-(--shadow-lift)"
          >
            <span>Get Started</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Link
            href="/signup"
            className="hidden h-9 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground sm:inline-flex"
          >
            Get Started
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex size-10 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted"
          >
            {menuOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div
        id="landing-mobile-menu"
        className={cn(
          'grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out lg:hidden',
          menuOpen ? 'grid-rows-[1fr] border-t border-border opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="min-h-0 bg-card px-4 pt-3 pb-5 shadow-(--shadow-lift) sm:px-6">
          <nav aria-label="Mobile landing navigation" className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-11 items-center justify-between rounded-xl px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <span>{item.label}</span>
                <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </a>
            ))}
            <Link
              href="/pricing"
              onClick={() => setMenuOpen(false)}
              className="flex min-h-11 items-center justify-between rounded-xl px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              <span>Full Pricing Matrix</span>
              <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </Link>
          </nav>

          <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-border pt-4 sm:grid-cols-2">
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-background text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              onClick={() => setMenuOpen(false)}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-(--shadow-card)"
            >
              <span>Start Free Workspace</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}
