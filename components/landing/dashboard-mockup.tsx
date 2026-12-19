'use client'

import {
  CheckCircle2,
  FolderKanban,
  LayoutGrid,
  ReceiptText,
  TrendingUp,
  UsersRound,
  Zap,
} from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { AnimatedCounter } from './motion-primitives'

const tabs = [
  { id: 'Overview', icon: LayoutGrid },
  { id: 'CRM & Deals', icon: UsersRound },
  { id: 'Projects', icon: FolderKanban },
  { id: 'Invoices', icon: ReceiptText },
] as const
type MockTab = (typeof tabs)[number]['id']

export function DashboardMockup() {
  const [tab, setTab] = useState<MockTab>('Overview')

  return (
    <div className="reveal float-gentle relative mx-auto w-full max-w-2xl" style={{ animationDelay: '200ms' }}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-[28px] bg-linear-to-tr from-primary/12 via-transparent to-gold/18 blur-xl sm:-inset-5"
      />

      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-lift) sm:rounded-3xl">
        {/* Browser chrome */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/60 px-3.5 py-2.5 sm:px-4 sm:py-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="size-2.5 rounded-full bg-destructive/60" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-gold" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
            <span className="ml-1.5 truncate font-mono text-[10px] font-medium text-muted-foreground sm:ml-2 sm:text-[11px]">
              app.bizos360.com · Okafor &amp; Lane
            </span>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Live Sync
          </span>
        </div>

        {/* Interactive Tab Bar */}
        <div className="scrollbar-thin flex items-center gap-1 overflow-x-auto border-b border-border bg-background/60 px-3 py-2 sm:px-4">
          <div role="tablist" aria-label="Dashboard preview tabs" className="flex min-w-max items-center gap-1">
            {tabs.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold transition-all sm:px-3 sm:text-xs',
                    active
                      ? 'bg-card text-primary shadow-(--shadow-card) ring-1 ring-border'
                      : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.id}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-3.5 p-3.5 sm:gap-4 sm:p-5">
          {tab === 'Overview' ? (
            <>
              <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-3 sm:gap-3">
                <div className="rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/25">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[11px] font-medium">Clients</span>
                    <UsersRound className="size-3.5 text-primary" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                    <AnimatedCounter value={248} />
                  </p>
                  <span className="font-mono text-[10px] font-medium text-primary">+6.4% mo</span>
                </div>

                <div className="rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/25">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[11px] font-medium">Active Projects</span>
                    <FolderKanban className="size-3.5 text-primary" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                    <AnimatedCounter value={36} />
                  </p>
                  <span className="font-mono text-[10px] font-medium text-primary">4 kicked off</span>
                </div>

                <div className="rounded-xl border border-border bg-background p-3 transition-colors hover:border-primary/25">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[11px] font-medium">Monthly Rev</span>
                    <ReceiptText className="size-3.5 text-gold-foreground" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                    <AnimatedCounter value={184320} prefix="$" />
                  </p>
                  <span className="font-mono text-[10px] font-medium text-primary">+9.1% vs Nov</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.3fr_1fr]">
                <div className="flex flex-col justify-between rounded-xl border border-border bg-background p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <TrendingUp className="size-3.5 text-primary" aria-hidden="true" />
                      Recognized Revenue
                    </span>
                    <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                      +39% net margin
                    </span>
                  </div>
                  <svg viewBox="0 0 280 86" className="mt-2 h-20 w-full" aria-hidden="true">
                    <defs>
                      <linearGradient id="hero-rev-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0,70 C32,64 56,56 84,58 C112,60 136,44 168,40 C198,36 226,28 280,12 L280,86 L0,86 Z"
                      fill="url(#hero-rev-fill)"
                    />
                    <path
                      d="M0,70 C32,64 56,56 84,58 C112,60 136,44 168,40 C198,36 226,28 280,12"
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                    />
                    <path
                      d="M0,78 C40,74 90,71 140,66 C190,62 230,58 280,50"
                      fill="none"
                      stroke="var(--gold)"
                      strokeWidth="1.75"
                      strokeDasharray="4 4"
                    />
                  </svg>
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-gold/40 bg-gold-soft/45 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Zap className="size-3.5 text-gold-foreground" aria-hidden="true" />
                    Smart Action Center
                  </div>
                  <div className="rounded-lg border border-border bg-card px-2.5 py-2 text-[11px]">
                    <p className="font-semibold text-foreground">3 invoices 14+ days overdue</p>
                    <p className="text-muted-foreground">$42,180 awaiting reminder</p>
                  </div>
                  <div className="rounded-lg border border-border bg-card px-2.5 py-2 text-[11px]">
                    <p className="font-semibold text-foreground">Brightwater renewal in 9d</p>
                    <p className="text-muted-foreground">$96,000 annual retainer</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 rounded-xl border border-border bg-background p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Delivery Portfolio</span>
                  <span className="font-mono text-[11px] text-muted-foreground">69% avg completion</span>
                </div>
                {[
                  { name: 'Patient Portal 2.0', client: 'Brightwater Health', pct: 82, tone: 'bg-primary' },
                  { name: 'Atlas Rebrand', client: 'Atlas Freight', pct: 58, tone: 'bg-gold' },
                  { name: 'Retail Analytics Suite', client: 'Merrow Labs', pct: 94, tone: 'bg-primary' },
                ].map((proj) => (
                  <div key={proj.name} className="grid grid-cols-[minmax(0,1fr)_72px_32px] items-center gap-2.5 text-xs sm:grid-cols-[1fr_96px_34px] sm:gap-3">
                    <span className="truncate font-medium text-foreground">
                      {proj.name} <span className="hidden text-muted-foreground sm:inline">· {proj.client}</span>
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <span className={cn('block h-full rounded-full transition-all duration-700', proj.tone)} style={{ width: `${proj.pct}%` }} />
                    </span>
                    <span className="text-right font-mono text-[11px] font-semibold tabular-nums">{proj.pct}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {tab === 'CRM & Deals' ? (
            <div className="flex flex-col gap-2.5">
              {[
                { company: 'Brightwater Health', contact: 'Naledi Dube · Healthcare', status: 'Active', val: '$96,000' },
                { company: 'Halden Logistics', contact: 'Marcus Halden · Enterprise', status: 'Active', val: '$148,000' },
                { company: 'Solenne Hotels Group', contact: 'Elise Moreau · Hospitality', status: 'Converted', val: '$72,000' },
                { company: 'Nordvik Energy', contact: 'Sofia Lindqvist · Energy', status: 'Interested', val: '$120,000' },
              ].map((c) => (
                <div
                  key={c.company}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{c.company}</p>
                    <p className="truncate text-muted-foreground">{c.contact}</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-primary">{c.status}</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">{c.val}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {tab === 'Projects' ? (
            <div className="flex flex-col gap-2.5">
              {[
                { code: 'PRJ-104', name: 'Patient Portal 2.0', owner: 'Amara Okafor', pct: 82, status: 'Active' },
                { code: 'PRJ-107', name: 'ERP Data Migration', owner: 'Priya Kapoor', pct: 41, status: 'Active' },
                { code: 'PRJ-109', name: 'Nordvik ESG Dashboard', owner: 'Jonah Mercer', pct: 65, status: 'On Hold' },
              ].map((p) => (
                <div key={p.code} className="rounded-xl border border-border bg-background px-3.5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-foreground">
                      <span className="mr-1.5 font-mono text-[10px] text-muted-foreground">{p.code}</span>
                      {p.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {p.status}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-[11px] text-muted-foreground">Lead: {p.owner}</span>
                    <div className="flex items-center gap-2">
                      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${p.pct}%` }} />
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums">{p.pct}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {tab === 'Invoices' ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                  94% Collection Rate (QTD)
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">$412,600 collected</span>
              </div>
              {[
                { num: 'INV-2418', client: 'Brightwater Health', amount: '$18,400', state: 'Paid', cls: 'bg-secondary text-primary' },
                { num: 'INV-2417', client: 'Solenne Hotels Group', amount: '€24,750', state: 'Pending', cls: 'bg-gold-soft text-gold-foreground' },
                { num: 'INV-2409', client: 'Halden Logistics', amount: '£16,800', state: 'Overdue', cls: 'bg-destructive/10 text-destructive' },
              ].map((inv) => (
                <div
                  key={inv.num}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold text-foreground">{inv.num}</p>
                    <p className="text-muted-foreground">{inv.client}</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className={cn('rounded-full px-2 py-0.5 font-semibold', inv.cls)}>{inv.state}</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">{inv.amount}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
