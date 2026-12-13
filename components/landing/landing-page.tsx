'use client'

import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Check,
  ChevronDown,
  FolderKanban,
  Globe2,
  LayoutGrid,
  ListChecks,
  Megaphone,
  Minus,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  UsersRound,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Logo } from '@/components/dashboard/logo'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { plans, type BillingCycle } from '@/lib/plans-data'
import { cn } from '@/lib/utils'
import { DashboardMockup } from './dashboard-mockup'
import { LandingNavbar } from './landing-navbar'
import { AnimatedCounter, ScrollReveal } from './motion-primitives'

const benefits = [
  {
    icon: Globe2,
    title: 'Built for international operations',
    detail: 'Invoice in USD, EUR, or GBP, coordinate distributed teams across timezones, and standardize reporting.',
  },
  {
    icon: Zap,
    title: 'Proactive Smart Action Center',
    detail: 'Automatically surfaces overdue invoices, blocked milestones, leave overlaps and retainer renewals.',
  },
  {
    icon: ShieldCheck,
    title: 'One calm source of truth',
    detail: 'Replace fragmented spreadsheets with cohesive CRM, project delivery, PTO tracking and executive analytics.',
  },
]

const modules = [
  { name: 'Overview Dashboard', desc: 'Executive KPIs, revenue curves, and deadlines.', icon: LayoutGrid, href: '/overview' },
  { name: 'Smart Action Center', desc: 'Priority operational triage and escalations.', icon: Zap, href: '/actions' },
  { name: 'Clients & CRM', desc: 'Accounts, deal pipelines, notes and follow-ups.', icon: UsersRound, href: '/clients' },
  { name: 'Projects', desc: 'Scope, budgets, milestones and schedule health.', icon: FolderKanban, href: '/projects' },
  { name: 'Tasks', desc: 'List, Kanban drag-and-drop and Calendar views.', icon: ListChecks, href: '/tasks' },
  { name: 'Team & Capacity', desc: 'Department directory, rates and weekly utilization.', icon: Users, href: '/team' },
  { name: 'Invoices & Payments', desc: 'Multi-currency ledger, line items and reminders.', icon: ReceiptText, href: '/invoices' },
  { name: 'Attendance & Leave', desc: 'Check-ins, leave approvals and holiday calendars.', icon: CalendarCheck, href: '/attendance' },
  { name: 'Reports & Analytics', desc: 'Margins, department output and budget burn.', icon: BarChart3, href: '/reports' },
  { name: 'Announcements', desc: 'Company-wide updates, wins and pinned policies.', icon: Megaphone, href: '/announcements' },
  { name: 'Workspace Settings', desc: 'Localization, roles, billing and security.', icon: Settings, href: '/settings' },
]

const workflowSteps = [
  {
    step: '01',
    title: 'Configure your global workspace',
    detail: 'Pick your currency, timezone, and team roles in under 60 seconds during onboarding.',
  },
  {
    step: '02',
    title: 'Onboard clients, projects & tasks',
    detail: 'Centralize every client retainer, milestone timeline, and sprint task in one unified structure.',
  },
  {
    step: '03',
    title: 'Track cashflow & act on signals',
    detail: 'Issue multi-currency invoices, approve leave without delivery gaps, and monitor live margins.',
  },
]

const faqs = [
  {
    q: 'Can I explore the full BizOS 360 dashboard before creating an account?',
    a: 'Yes. Click "Explore Live Demo" or sign in with our one-click demo executive account on the Login page to browse all 11 dashboard modules immediately.',
  },
  {
    q: 'Are multi-currency and international teams supported?',
    a: 'Yes. BizOS 360 supports USD, EUR, GBP and AED invoicing, per-member regional timezones, and workspace localization defaults in Settings.',
  },
  {
    q: 'Can we switch between Monthly and Yearly billing later?',
    a: 'Yes. You can switch between Free, Starter, Professional, and Business plans or change billing cycles anytime through the Pricing & Billing workflow.',
  },
  {
    q: 'Is real payment processing active in this frontend build?',
    a: 'No. This frontend release uses an interactive demo checkout and localStorage session persistence so you can validate every SaaS flow safely without real charges.',
  },
]

export function LandingPage() {
  const [cycle, setCycle] = useState<BillingCycle>('yearly')
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [legalDoc, setLegalDoc] = useState<'Privacy Policy' | 'Terms of Service' | 'Security' | null>(null)

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <LandingNavbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border/70">
          <div
            aria-hidden="true"
            className="drift-slow pointer-events-none absolute -top-24 left-1/4 size-[460px] rounded-full bg-secondary/70 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="drift-slow pointer-events-none absolute top-28 right-1/6 size-[360px] rounded-full bg-gold-soft/70 blur-3xl [animation-delay:2s]"
          />

          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:px-8 lg:py-20">
            <div className="flex flex-col items-start gap-6">
              <span
                className="reveal inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold-soft px-3.5 py-1 font-mono text-[11px] font-semibold tracking-[0.12em] text-gold-foreground uppercase"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                BizOS 360 · International Business OS
              </span>

              <h1
                className="reveal text-4xl leading-[1.08] font-semibold tracking-tight text-balance text-foreground sm:text-5xl lg:text-[54px]"
                style={{ animationDelay: '70ms' }}
              >
                One calm operating system for your entire business.
              </h1>

              <p
                className="reveal max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg"
                style={{ animationDelay: '130ms' }}
              >
                Unite Clients &amp; CRM, Projects, Tasks, Team Capacity, Multi-Currency Invoices, and Executive Analytics in a refined workspace designed for modern global firms.
              </p>

              <div className="reveal flex flex-wrap items-center gap-3 pt-1" style={{ animationDelay: '190ms' }}>
                <Link
                  href="/signup"
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-0.5 hover:bg-primary/90"
                >
                  Get Started Free
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/overview"
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground shadow-(--shadow-card) transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:bg-secondary/50"
                >
                  Explore Live Demo
                </Link>
                <Link
                  href="/splash"
                  className="inline-flex h-12 items-center px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                >
                  Watch Intro
                </Link>
              </div>

              <div className="reveal mt-2 grid w-full max-w-lg grid-cols-3 gap-4 border-t border-border pt-6" style={{ animationDelay: '250ms' }}>
                <div>
                  <p className="text-2xl font-semibold text-foreground">
                    <AnimatedCounter value={28} suffix="+" />
                  </p>
                  <p className="text-xs text-muted-foreground">Countries active</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold text-primary">
                    <AnimatedCounter value={94} suffix="%" />
                  </p>
                  <p className="text-xs text-muted-foreground">Avg collection rate</p>
                </div>
                <div>
                  <p className="text-2xl font-semibold text-foreground">
                    <AnimatedCounter value={11} />
                  </p>
                  <p className="text-xs text-muted-foreground">Unified modules</p>
                </div>
              </div>
            </div>

            <DashboardMockup />
          </div>
        </section>

        {/* Benefits */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="flex flex-col items-center gap-3 text-center">
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">Why BizOS 360</p>
            <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Clarity from first client touchpoint to settled invoice
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Built for consultancies, studios, and distributed teams that outgrew disconnected tools.
            </p>
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {benefits.map((b, i) => {
              const Icon = b.icon
              return (
                <ScrollReveal key={b.title} delay={i * 70}>
                  <article className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-(--shadow-lift)">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary">
                      <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <h3 className="text-lg font-semibold text-foreground">{b.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{b.detail}</p>
                  </article>
                </ScrollReveal>
              )
            })}
          </div>
        </section>

        {/* Features & Modules */}
        <section id="features" className="border-y border-border bg-card/60">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <ScrollReveal className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="flex flex-col gap-2">
                <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">
                  Complete Suite
                </p>
                <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  11 connected modules, zero tool sprawl
                </h2>
              </div>
              <Link href="/overview" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                Open live workspace
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </ScrollReveal>

            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {modules.map((mod, idx) => {
                const Icon = mod.icon
                return (
                  <ScrollReveal key={mod.name} delay={Math.min(idx, 7) * 45}>
                    <Link
                      href={mod.href}
                      className="group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-(--shadow-lift)"
                    >
                      <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <h3 className="text-[15px] font-semibold text-foreground group-hover:text-primary">{mod.name}</h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">{mod.desc}</p>
                    </Link>
                  </ScrollReveal>
                )
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="flex flex-col items-center gap-3 text-center">
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">How It Works</p>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">From setup to executive clarity</h2>
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {workflowSteps.map((item, i) => (
              <ScrollReveal key={item.step} delay={i * 80}>
                <article className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card)">
                  <span className="inline-flex w-fit rounded-lg bg-gold-soft px-2.5 py-1 font-mono text-xs font-bold text-gold-foreground">
                    STEP {item.step}
                  </span>
                  <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-y border-border bg-card/60">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <ScrollReveal className="flex flex-col items-center gap-4 text-center">
              <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">Pricing</p>
              <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Simple plans that scale with your team
              </h2>

              <div
                role="group"
                aria-label="Billing interval"
                className="mt-2 inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-(--shadow-card)"
              >
                <button
                  type="button"
                  aria-pressed={cycle === 'monthly'}
                  onClick={() => setCycle('monthly')}
                  className={cn(
                    'h-9 rounded-lg px-4 text-sm font-semibold transition-all',
                    cycle === 'monthly' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  aria-pressed={cycle === 'yearly'}
                  onClick={() => setCycle('yearly')}
                  className={cn(
                    'inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all',
                    cycle === 'yearly' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  Yearly
                  <span className="rounded-full bg-gold-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-gold-foreground">
                    Save 20%
                  </span>
                </button>
              </div>
            </ScrollReveal>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              {plans.map((plan, idx) => {
                const price = cycle === 'yearly' ? plan.yearlyUsd : plan.monthlyUsd
                return (
                  <ScrollReveal key={plan.id} delay={idx * 60}>
                    <article
                      className={cn(
                        'relative flex h-full flex-col gap-5 rounded-2xl border bg-card p-6 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-1 hover:shadow-(--shadow-lift)',
                        plan.popular ? 'border-primary ring-2 ring-primary/15' : 'border-border',
                      )}
                    >
                      {plan.popular ? (
                        <span className="absolute -top-3 right-5 rounded-full bg-gold px-3 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-foreground uppercase">
                          Recommended
                        </span>
                      ) : null}

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-lg font-semibold text-foreground">{plan.name}</h3>
                          <span className="font-mono text-[11px] text-muted-foreground">{plan.seats}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{plan.tagline}</p>
                      </div>

                      <div className="flex items-baseline gap-1.5 border-y border-border py-4">
                        <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums">${price}</span>
                        <span className="text-xs text-muted-foreground">
                          USD / mo {price === 0 ? 'forever' : cycle === 'yearly' ? '· billed yearly' : ''}
                        </span>
                      </div>

                      <ul className="flex flex-1 flex-col gap-2.5 text-xs">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2 text-foreground">
                            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <Link
                        href={`/checkout?plan=${plan.id}&billing=${cycle}`}
                        className={cn(
                          'inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-all',
                          plan.popular
                            ? 'bg-primary text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90'
                            : 'border border-border bg-background text-foreground hover:border-primary/40 hover:bg-secondary/50',
                        )}
                      >
                        {plan.cta}
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    </article>
                  </ScrollReveal>
                )
              })}
            </div>

            <div className="mt-8 text-center">
              <Link href="/pricing" className="text-sm font-semibold text-primary hover:underline">
                View full feature comparison matrix →
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <ScrollReveal className="flex flex-col items-center gap-2 text-center">
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">FAQ</p>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Common questions</h2>
          </ScrollReveal>

          <div className="mt-10 flex flex-col gap-3">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div key={item.q} className="overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-foreground hover:bg-muted/40 sm:text-base"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <Minus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                  </button>
                  {isOpen ? (
                    <div className="border-t border-border px-5 py-4 text-sm leading-relaxed text-muted-foreground">
                      {item.a}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-primary p-8 text-primary-foreground shadow-(--shadow-lift) md:flex-row md:items-center md:p-12">
              <div className="flex max-w-xl flex-col gap-2">
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  Ready to run your company from BizOS 360?
                </h2>
                <p className="text-sm leading-relaxed text-primary-foreground/80 sm:text-base">
                  Create your free workspace or jump straight into the interactive Overview dashboard.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center rounded-xl bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                >
                  Login to Demo
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-gold px-5 text-sm font-semibold text-foreground transition-opacity hover:opacity-95"
                >
                  Get Started Free
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="flex flex-col gap-3">
            <Logo />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Modern SaaS business operating system for international teams, consultancies and agencies.
            </p>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Product</p>
            <Link href="/overview" className="text-muted-foreground hover:text-foreground">
              Overview Dashboard
            </Link>
            <Link href="/clients" className="text-muted-foreground hover:text-foreground">
              Clients &amp; CRM
            </Link>
            <Link href="/projects" className="text-muted-foreground hover:text-foreground">
              Projects &amp; Tasks
            </Link>
            <Link href="/invoices" className="text-muted-foreground hover:text-foreground">
              Invoices &amp; Billing
            </Link>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Access</p>
            <Link href="/splash" className="text-muted-foreground hover:text-foreground">
              Splash Intro
            </Link>
            <Link href="/login" className="text-muted-foreground hover:text-foreground">
              Sign in
            </Link>
            <Link href="/signup" className="text-muted-foreground hover:text-foreground">
              Create account
            </Link>
            <Link href="/pricing" className="text-muted-foreground hover:text-foreground">
              Pricing &amp; Plans
            </Link>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Legal</p>
            {(['Privacy Policy', 'Terms of Service', 'Security'] as const).map((doc) => (
              <button
                key={doc}
                type="button"
                onClick={() => setLegalDoc(doc)}
                className="w-fit text-left text-muted-foreground hover:text-foreground"
              >
                {doc}
              </button>
            ))}
          </div>
        </div>
        <div className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground">
          © 2026 BizOS 360. Frontend demo environment — all sample data is simulated.
        </div>
      </footer>

      <Dialog open={legalDoc !== null} onOpenChange={(open) => !open && setLegalDoc(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{legalDoc}</DialogTitle>
            <DialogDescription>
              BizOS 360 frontend preview documentation. All sample records, demo sign-in flows and checkout confirmations stay local in your browser.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  )
}
