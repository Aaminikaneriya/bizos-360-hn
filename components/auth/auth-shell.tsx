import { CheckCircle2, Globe2, ShieldCheck, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { Logo } from '@/components/dashboard/logo'
import { cn } from '@/lib/utils'

const highlights = [
  {
    icon: Globe2,
    title: 'Built for global teams',
    detail: 'Multi-currency invoicing, regional timezones and unified client delivery.',
  },
  {
    icon: ShieldCheck,
    title: 'Enterprise-grade governance',
    detail: 'Role-based approvals, audit timelines and predictable retainer margins.',
  },
  {
    icon: Sparkles,
    title: 'Smart Action Center',
    detail: 'Surface overdue invoices, at-risk milestones and PTO overlaps automatically.',
  },
]

export function AuthNav({ active }: { active: 'login' | 'signup' | 'forgot' | 'reset' | 'verify' | 'pricing' | 'onboarding' }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2">
            <Logo />
          </Link>
          <nav aria-label="Public navigation" className="hidden items-center gap-1 md:flex">
            {[
              { key: 'home', label: 'Home', href: '/' },
              { key: 'pricing', label: 'Pricing', href: '/pricing' },
              { key: 'login', label: 'Sign in', href: '/login' },
              { key: 'signup', label: 'Sign up', href: '/signup' },
            ].map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                  active === item.key
                    ? 'bg-secondary text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/pricing"
            className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:hidden"
          >
            Pricing
          </Link>
          {active === 'login' ? (
            <Link
              href="/signup"
              className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:bg-primary/90"
            >
              Get started
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-(--shadow-card) transition-colors hover:border-primary/30 hover:bg-secondary/50"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}

export function AuthShell({
  active,
  children,
}: {
  active: 'login' | 'signup' | 'forgot' | 'reset' | 'verify' | 'onboarding'
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AuthNav active={active} />

      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_480px] lg:gap-12 lg:px-8 lg:py-12">
        <main className="mx-auto w-full max-w-md">{children}</main>

        <aside
          aria-label="BizOS 360 platform highlights"
          className="reveal relative hidden overflow-hidden rounded-3xl bg-primary p-8 text-primary-foreground shadow-(--shadow-lift) lg:flex lg:min-h-[580px] lg:flex-col lg:justify-between"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full border border-primary-foreground/10 bg-primary-foreground/5"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-20 size-64 rounded-full border border-gold/25"
          />

          <div className="relative flex flex-col gap-5">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-primary-foreground/15 bg-primary-foreground/10 px-3 py-1 font-mono text-[11px] font-medium tracking-[0.12em] text-gold uppercase">
              International SaaS Suite
            </span>
            <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance">
              Run clients, projects, billing and people from one calm operating system.
            </h2>
            <p className="text-sm leading-relaxed text-primary-foreground/80">
              Trusted by modern consultancies, agencies and operations teams across 28 countries.
            </p>
          </div>

          <ul className="relative flex flex-col gap-4 py-6">
            {highlights.map((item) => {
              const Icon = item.icon
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-primary-foreground/10 bg-primary-foreground/5 p-4 backdrop-blur-xs"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gold/20 text-gold">
                    <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <p className="text-sm font-semibold text-primary-foreground">{item.title}</p>
                    <p className="text-xs leading-relaxed text-primary-foreground/75">{item.detail}</p>
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="relative flex items-center justify-between border-t border-primary-foreground/15 pt-5 text-xs text-primary-foreground/80">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-gold" aria-hidden="true" />
              SOC 2 &amp; GDPR ready controls
            </span>
            <Link href="/pricing" className="font-semibold text-gold hover:underline">
              Explore plans →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
