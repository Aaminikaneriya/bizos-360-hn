'use client'

import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  FolderKanban,
  Globe2,
  Layers,
  LayoutGrid,
  ListChecks,
  Lock,
  Megaphone,
  Minus,
  Quote,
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

const trustFirms = [
  { name: 'Okafor & Lane', city: 'London' },
  { name: 'Nordvik Advisory', city: 'Stockholm' },
  { name: 'Brightwater Group', city: 'Boston' },
  { name: 'Atelier Moreau', city: 'Paris' },
  { name: 'Merrow Labs', city: 'Seattle' },
]

const benefits = [
  {
    icon: Globe2,
    badge: 'Multi-Region Ready',
    title: 'Built for international operations',
    detail: 'Invoice in USD, EUR, or GBP, coordinate distributed teams across timezones, and standardize reporting in one place.',
  },
  {
    icon: Zap,
    badge: 'Proactive Signals',
    title: 'Smart Action Center triage',
    detail: 'Automatically surfaces overdue invoices, blocked milestones, leave overlaps and retainer renewals before deadlines slip.',
  },
  {
    icon: ShieldCheck,
    badge: 'Tenant Isolated',
    title: 'Role-gated workspace security',
    detail: 'Verified email access, HttpOnly JWT sessions, Owner/Admin/Manager/Employee permissions and isolated company workspaces.',
  },
]

const moduleCategories = ['All', 'CRM & Revenue', 'Delivery & Team', 'Finance & Ops'] as const
type ModuleCategory = (typeof moduleCategories)[number]

const modules: {
  name: string
  desc: string
  icon: typeof LayoutGrid
  href: string
  category: Exclude<ModuleCategory, 'All'>
}[] = [
  { name: 'Overview Dashboard', desc: 'Executive KPIs, revenue curves, and upcoming deadlines.', icon: LayoutGrid, href: '/overview', category: 'Finance & Ops' },
  { name: 'Smart Action Center', desc: 'Priority operational triage, escalations and reminders.', icon: Zap, href: '/actions', category: 'Finance & Ops' },
  { name: 'Clients & CRM', desc: 'Accounts, qualified leads, deal pipelines, notes and follow-ups.', icon: UsersRound, href: '/clients', category: 'CRM & Revenue' },
  { name: 'Projects', desc: 'Scope, budgets, milestones, teams and schedule health.', icon: FolderKanban, href: '/projects', category: 'Delivery & Team' },
  { name: 'Tasks', desc: 'List, Kanban workflow boards and Calendar scheduling.', icon: ListChecks, href: '/tasks', category: 'Delivery & Team' },
  { name: 'Team & Capacity', desc: 'Member directory, billable rates and weekly utilization.', icon: Users, href: '/team', category: 'Delivery & Team' },
  { name: 'Invoices & Payments', desc: 'Multi-currency ledger, tax/discounts and PDF exports.', icon: ReceiptText, href: '/invoices', category: 'CRM & Revenue' },
  { name: 'Attendance & Leave', desc: 'Check-ins, leave approvals and regional holiday calendars.', icon: CalendarCheck, href: '/attendance', category: 'Delivery & Team' },
  { name: 'Reports & Analytics', desc: 'Net margins, department output, client value and burn rate.', icon: BarChart3, href: '/reports', category: 'Finance & Ops' },
  { name: 'Announcements', desc: 'Targeted company updates, wins and pinned policies.', icon: Megaphone, href: '/announcements', category: 'Delivery & Team' },
  { name: 'Workspace Settings', desc: 'Localization, billing plans, roles and security controls.', icon: Settings, href: '/settings', category: 'Finance & Ops' },
]

const workflowSteps = [
  {
    step: '01',
    title: 'Launch your isolated workspace',
    detail: 'Sign up, verify your work email, and configure currency, timezone, and team roles in under a minute.',
  },
  {
    step: '02',
    title: 'Unify clients, projects & sprints',
    detail: 'Convert leads into clients, scope milestone budgets, and assign tasks across List, Kanban, and Calendar views.',
  },
  {
    step: '03',
    title: 'Automate billing & capacity decisions',
    detail: 'Generate PDF invoices in local currencies, approve PTO without delivery blind spots, and act on live margin signals.',
  },
]

const useCases = [
  {
    id: 'consulting',
    label: 'Consulting Firms',
    icon: Briefcase,
    headline: 'Keep client retainers, delivery milestones, and billable utilization aligned',
    description:
      'Managing partner teams use BizOS 360 to tie client health directly to project burn and overdue invoices—without chasing five spreadsheets before Monday partner meetings.',
    highlights: [
      'Convert inbound leads directly into retainer clients',
      'Monitor consultant capacity & project budget utilization live',
      'Spot at-risk milestones and overdue invoices automatically',
    ],
    metricLabel: 'Average collection lift',
    metricValue: '+38%',
  },
  {
    id: 'agencies',
    label: 'Digital Studios & Agencies',
    icon: Layers,
    headline: 'Coordinate design, engineering, and account managers across every sprint',
    description:
      'Move seamlessly from sales proposal to project kickoff. Designers and engineers work in Tasks while account leads track deadlines and client feedback notes.',
    highlights: [
      'Switch effortlessly between Kanban, List, and Calendar tasks',
      'Role-based access so Employees stay focused on delivery',
      'Instant PDF invoices linked straight to client engagements',
    ],
    metricLabel: 'Tools consolidated',
    metricValue: '5 → 1',
  },
  {
    id: 'global',
    label: 'Distributed Global Teams',
    icon: Building2,
    headline: 'Run multi-hub teams across currencies, holidays, and hybrid schedules',
    description:
      'Whether your team spans London, Stockholm, New York, or Toronto, everyone stays synchronized on daily remote/office check-ins and regional holiday calendars.',
    highlights: [
      'Multi-currency invoicing in USD, EUR & GBP',
      'Daily Remote / In-Office check-ins & PTO overlap warnings',
      'Targeted announcements for regional hubs or specific teams',
    ],
    metricLabel: 'Time saved weekly',
    metricValue: '8.5 hrs',
  },
]

const testimonials = [
  {
    quote:
      'Replacing separate CRM, task board, and invoicing tools with BizOS 360 gave our partners a single Monday morning view—and cut overdue receivables by more than a third.',
    author: 'Amara Okafor',
    role: 'Managing Director · Okafor & Lane Consulting',
    location: 'London, UK',
    metric: '42% faster invoice collection',
    initials: 'AO',
  },
  {
    quote:
      'Our consultants work across Stockholm and Berlin. Having leave approvals, project milestones, and EUR/USD billing inside one clean interface saved hours every week.',
    author: 'Sofia Lindqvist',
    role: 'Managing Partner · Nordvik Advisory Group',
    location: 'Stockholm, SE',
    metric: '1 platform instead of 5 tools',
    initials: 'SL',
  },
  {
    quote:
      'The Smart Action Center catches retainer renewals and coverage overlaps before they become client surprises. Setup took our 18-person studio less than an afternoon.',
    author: 'Claire Moreau',
    role: 'Operations Lead · Atelier Moreau SARL',
    location: 'Paris, FR',
    metric: '94% QTD collection rate',
    initials: 'CM',
  },
]

const faqs = [
  {
    q: 'How does multi-tenant workspace isolation work in BizOS 360?',
    a: 'Every company operates inside an isolated workspace backed by role-based access control (Owner, Admin, Manager, Employee). Server-side session verification ensures users can only access data belonging to their active workspace.',
  },
  {
    q: 'Are international currencies and distributed teams supported?',
    a: 'Yes. Workspaces support USD, EUR, and GBP invoicing with downloadable PDF invoices, per-member regional timezones, remote/in-office check-ins, and customizable localization defaults in Settings.',
  },
  {
    q: 'Can we start on the Free plan and upgrade later?',
    a: 'Yes. You can register on the Free plan to test CRM, Tasks, and Projects with your team, then switch between Starter, Professional, and Business plans or change Monthly/Yearly billing anytime.',
  },
  {
    q: 'How are signup and password recovery secured?',
    a: 'Accounts require email verification via time-limited SHA-256 hashed tokens/OTP before activating sessions, passwords are hashed with bcrypt, and session cookies are stored with HttpOnly and SameSite protections.',
  },
]

export function LandingPage() {
  const [moduleFilter, setModuleFilter] = useState<ModuleCategory>('All')
  const [activeCaseId, setActiveCaseId] = useState<string>(useCases[0].id)
  const [cycle, setCycle] = useState<BillingCycle>('yearly')
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [legalDoc, setLegalDoc] = useState<'Privacy Policy' | 'Terms of Service' | 'Security' | null>(null)

  const visibleModules =
    moduleFilter === 'All' ? modules : modules.filter((m) => m.category === moduleFilter)
  const activeCase = useCases.find((u) => u.id === activeCaseId) ?? useCases[0]
  const ActiveCaseIcon = activeCase.icon

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <LandingNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-border/80">
          <div aria-hidden="true" className="bg-grid-sage pointer-events-none absolute inset-0 opacity-60" />
          <div
            aria-hidden="true"
            className="drift-slow pointer-events-none absolute -top-28 left-1/4 size-[420px] rounded-full bg-secondary/80 blur-3xl sm:size-[520px]"
          />
          <div
            aria-hidden="true"
            className="drift-slow pointer-events-none absolute top-24 right-1/6 size-[300px] rounded-full bg-gold-soft/80 blur-3xl [animation-delay:2s] sm:size-[400px]"
          />

          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:gap-12 lg:px-8 lg:py-22">
            <div className="flex flex-col items-start gap-5 sm:gap-6">
              <span className="reveal inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold-soft/90 px-3.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-gold-foreground uppercase sm:text-[11px]">
                <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
                BizOS 360 · International Business OS
              </span>

              <h1
                className="reveal text-[32px] leading-[1.1] font-semibold tracking-tight text-balance text-foreground min-[480px]:text-[40px] sm:text-5xl lg:text-[56px]"
                style={{ animationDelay: '70ms' }}
              >
                One calm operating system for your entire business.
              </h1>

              <p
                className="reveal max-w-xl text-[15px] leading-relaxed text-pretty text-muted-foreground sm:text-lg"
                style={{ animationDelay: '130ms' }}
              >
                Unite Clients &amp; CRM, Projects, Tasks, Team Capacity, Multi-Currency Invoices, and Executive Analytics in a refined workspace designed for modern global firms.
              </p>

              <div
                className="reveal flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center"
                style={{ animationDelay: '190ms' }}
              >
                <Link
                  href="/signup"
                  className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-0.5 hover:bg-primary/90 sm:w-auto"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground shadow-(--shadow-card) transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:bg-secondary/50 sm:w-auto"
                >
                  Sign in to Workspace
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex h-10 items-center justify-center px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-primary sm:h-12"
                >
                  Compare Plans →
                </Link>
              </div>

              <div
                className="reveal mt-2 grid w-full max-w-lg grid-cols-3 gap-3 border-t border-border pt-6 sm:gap-4"
                style={{ animationDelay: '250ms' }}
              >
                <div>
                  <p className="text-xl font-semibold text-foreground sm:text-[26px]">
                    <AnimatedCounter value={28} suffix="+" />
                  </p>
                  <p className="text-[11px] text-muted-foreground sm:text-xs">Countries active</p>
                </div>
                <div>
                  <p className="text-xl font-semibold text-primary sm:text-[26px]">
                    <AnimatedCounter value={94} suffix="%" />
                  </p>
                  <p className="text-[11px] text-muted-foreground sm:text-xs">Collection rate</p>
                </div>
                <div>
                  <p className="text-xl font-semibold text-foreground sm:text-[26px]">
                    <AnimatedCounter value={11} />
                  </p>
                  <p className="text-[11px] text-muted-foreground sm:text-xs">Unified modules</p>
                </div>
              </div>
            </div>

            <DashboardMockup />
          </div>
        </section>

        {/* Trust Strip */}
        <section aria-label="International firms" className="border-b border-border/80 bg-card/70">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
            <p className="shrink-0 text-center font-mono text-[11px] font-medium tracking-[0.12em] text-muted-foreground uppercase lg:text-left">
              Built for global consultancies &amp; agencies
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 lg:justify-end">
              {trustFirms.map((firm) => (
                <div key={firm.name} className="flex items-center gap-2 whitespace-nowrap text-foreground/75 transition-colors hover:text-foreground">
                  <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
                  <span className="text-[13px] font-semibold tracking-tight sm:text-sm">{firm.name}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits Section */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-22">
          <ScrollReveal className="flex flex-col items-center gap-3 text-center">
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">Why BizOS 360</p>
            <h2 className="max-w-2xl text-2xl font-semibold tracking-tight text-balance text-foreground sm:text-3xl lg:text-4xl">
              Clarity from first client touchpoint to settled invoice
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Designed for consultancies, studios, and distributed teams that outgrew fragmented spreadsheets and disconnected point tools.
            </p>
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            {benefits.map((b, i) => {
              const Icon = b.icon
              return (
                <ScrollReveal key={b.title} delay={i * 75}>
                  <article className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-(--shadow-lift)">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex size-11 items-center justify-center rounded-xl bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <span className="rounded-full bg-gold-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold text-gold-foreground">
                        {b.badge}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">{b.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{b.detail}</p>
                  </article>
                </ScrollReveal>
              )
            })}
          </div>
        </section>

        {/* Features & 11 Modules */}
        <section id="features" className="border-y border-border bg-card/65">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-22">
            <ScrollReveal className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="flex flex-col gap-2">
                <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">
                  Complete Suite
                </p>
                <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                  11 connected modules, zero tool sprawl
                </h2>
                <p className="max-w-xl text-sm text-muted-foreground sm:text-base">
                  Filter by operational discipline to inspect how BizOS 360 connects revenue, delivery, people, and finance.
                </p>
              </div>

              <div role="group" aria-label="Filter platform modules" className="flex flex-wrap items-center gap-1.5">
                {moduleCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={moduleFilter === cat}
                    onClick={() => setModuleFilter(cat)}
                    className={cn(
                      'inline-flex h-9 items-center rounded-full border px-3.5 text-xs font-semibold transition-all',
                      moduleFilter === cat
                        ? 'border-primary bg-primary text-primary-foreground shadow-(--shadow-card)'
                        : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground',
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </ScrollReveal>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleModules.map((mod, idx) => {
                const Icon = mod.icon
                return (
                  <ScrollReveal key={mod.name} delay={Math.min(idx, 7) * 40}>
                    <Link
                      href={mod.href}
                      className="group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-(--shadow-lift)"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                          <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <span className="font-mono text-[10px] font-medium text-muted-foreground">{mod.category}</span>
                      </div>
                      <h3 className="text-[15px] font-semibold text-foreground group-hover:text-primary">{mod.name}</h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">{mod.desc}</p>
                    </Link>
                  </ScrollReveal>
                )
              })}
            </div>
          </div>
        </section>

        {/* Business Solutions & Use Cases */}
        <section id="solutions" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-22">
          <ScrollReveal className="flex flex-col items-center gap-3 text-center">
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">
              Solutions &amp; Use Cases
            </p>
            <h2 className="max-w-2xl text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
              Tailored for how modern service teams operate
            </h2>
          </ScrollReveal>

          <ScrollReveal delay={80} className="mt-8">
            <div className="flex flex-wrap justify-center gap-2">
              {useCases.map((uc) => {
                const Icon = uc.icon
                const active = uc.id === activeCaseId
                return (
                  <button
                    key={uc.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveCaseId(uc.id)}
                    className={cn(
                      'inline-flex h-11 items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-all sm:text-sm',
                      active
                        ? 'border-primary bg-primary text-primary-foreground shadow-(--shadow-card)'
                        : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground',
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{uc.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)] lg:items-center lg:p-10">
              <div className="flex flex-col gap-4">
                <div className="inline-flex w-fit items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary">
                  <ActiveCaseIcon className="size-3.5" aria-hidden="true" />
                  <span>{activeCase.label}</span>
                </div>
                <h3 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                  {activeCase.headline}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{activeCase.description}</p>
                <ul className="mt-1 flex flex-col gap-2.5">
                  {activeCase.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5 text-sm text-foreground">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-background p-6">
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-gold-foreground uppercase">
                    Verified Impact
                  </p>
                  <p className="mt-2 text-4xl font-bold tracking-tight text-primary sm:text-5xl">
                    {activeCase.metricValue}
                  </p>
                  <p className="mt-1 text-sm font-medium text-foreground">{activeCase.metricLabel}</p>
                </div>
                <div className="border-t border-border pt-4">
                  <Link
                    href="/signup"
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90"
                  >
                    Configure for {activeCase.label}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-y border-border bg-card/65">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-22">
            <ScrollReveal className="flex flex-col items-center gap-3 text-center">
              <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">How It Works</p>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                From signup to executive clarity
              </h2>
            </ScrollReveal>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {workflowSteps.map((item, i) => (
                <ScrollReveal key={item.step} delay={i * 80}>
                  <article className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex w-fit rounded-lg bg-gold-soft px-2.5 py-1 font-mono text-xs font-bold text-gold-foreground">
                        STEP {item.step}
                      </span>
                      <span className="h-px flex-1 bg-border ml-3 hidden md:block" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{item.detail}</p>
                  </article>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-22">
          <ScrollReveal className="flex flex-col items-center gap-4 text-center">
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">Pricing</p>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
              Transparent plans that scale with your team
            </h2>
            <p className="max-w-lg text-sm text-muted-foreground sm:text-base">
              Start free with full workspace isolation. Upgrade seamlessly as seats, client retainers, and reporting needs expand.
            </p>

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

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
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
        </section>

        {/* Testimonials & Security Trust */}
        <section className="border-y border-border bg-card/65">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-22">
            <ScrollReveal className="flex flex-col items-center gap-3 text-center">
              <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">
                Customer Stories
              </p>
              <h2 className="max-w-2xl text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                Trusted by leadership teams who value calm execution
              </h2>
            </ScrollReveal>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {testimonials.map((t, i) => (
                <ScrollReveal key={t.author} delay={i * 75}>
                  <figure className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <Quote className="size-5 text-gold" aria-hidden="true" />
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                          {t.metric}
                        </span>
                      </div>
                      <blockquote className="text-sm leading-relaxed text-foreground">
                        “{t.quote}”
                      </blockquote>
                    </div>

                    <figcaption className="flex items-center gap-3 border-t border-border pt-4">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                        {t.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{t.author}</p>
                        <p className="truncate text-xs text-muted-foreground">{t.role}</p>
                        <p className="font-mono text-[10px] text-muted-foreground">{t.location}</p>
                      </div>
                    </figcaption>
                  </figure>
                </ScrollReveal>
              ))}
            </div>

            <ScrollReveal delay={120} className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'HttpOnly JWT Cookies', detail: 'Session tokens protected from JS' },
                { label: 'Workspace Isolation', detail: 'Strict tenant query boundaries' },
                { label: 'Role-Based Access', detail: 'Owner, Admin, Manager & Employee' },
                { label: 'Encrypted Credentials', detail: 'bcrypt password & SHA-256 token hashing' },
              ].map((badge) => (
                <div
                  key={badge.label}
                  className="flex items-start gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-xs"
                >
                  <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-foreground">{badge.label}</p>
                    <p className="text-muted-foreground">{badge.detail}</p>
                  </div>
                </div>
              ))}
            </ScrollReveal>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-22">
          <ScrollReveal className="flex flex-col items-center gap-2 text-center">
            <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">FAQ</p>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
              Common questions
            </h2>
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
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-foreground transition-colors hover:bg-muted/40 sm:text-base"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <Minus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    )}
                  </button>
                  <div
                    className={cn(
                      'grid transition-[grid-template-rows,opacity] duration-250 ease-out',
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                    )}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="border-t border-border px-5 py-4 text-sm leading-relaxed text-muted-foreground">
                        {item.a}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="relative overflow-hidden rounded-3xl bg-primary p-7 text-primary-foreground shadow-(--shadow-lift) sm:p-10 md:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-gold/20 blur-3xl"
              />
              <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                <div className="flex max-w-xl flex-col gap-2">
                  <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold uppercase">
                    Ready in under 60 seconds
                  </p>
                  <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                    Run your entire company from BizOS 360.
                  </h2>
                  <p className="text-sm leading-relaxed text-primary-foreground/85 sm:text-base">
                    Create your isolated company workspace free or sign in to explore the live platform.
                  </p>
                </div>
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gold px-5 text-sm font-semibold text-foreground transition-opacity hover:opacity-95"
                  >
                    <span>Get Started Free</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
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
              Modern SaaS business operating system for international teams, consultancies, and agencies.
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
            <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Platform</p>
            <Link href="/splash" className="text-muted-foreground hover:text-foreground">
              Brand Intro
            </Link>
            <Link href="/login" className="text-muted-foreground hover:text-foreground">
              Sign in
            </Link>
            <Link href="/signup" className="text-muted-foreground hover:text-foreground">
              Create Workspace
            </Link>
            <Link href="/pricing" className="text-muted-foreground hover:text-foreground">
              Pricing &amp; Plans
            </Link>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">Governance</p>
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
          © 2026 BizOS 360. Unified Workspace Operations Platform.
        </div>
      </footer>

      <Dialog open={legalDoc !== null} onOpenChange={(open) => !open && setLegalDoc(null)}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{legalDoc}</DialogTitle>
            <DialogDescription>
              {legalDoc === 'Security'
                ? 'BizOS 360 protects workspace access with bcrypt-hashed passwords, SHA-256 verification/reset tokens, HttpOnly JWT session cookies, and strict server-side workspace isolation.'
                : 'BizOS 360 workspace data is scoped strictly to each authenticated organization with role-based permissions enforced on the server.'}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  )
}
