'use client'

import { CheckCircle2, FolderKanban, ReceiptText, UsersRound, Zap } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { AnimatedCounter } from './motion-primitives'

const tabs = ['Overview', 'CRM & Deals', 'Invoices'] as const
type MockTab = (typeof tabs)[number]

export function DashboardMockup() {
  const [tab, setTab] = useState<MockTab>('Overview')

  return (
    <div className="reveal float-gentle relative mx-auto w-full max-w-2xl" style={{ animationDelay: '220ms' }}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-[28px] bg-linear-to-tr from-primary/10 via-transparent to-gold/15 blur-xl"
      />

      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-lift)">
        <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/50 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-destructive/60" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-gold" aria-hidden="true" />
            <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
            <span className="ml-2 font-mono text-[11px] font-medium text-muted-foreground">
              app.bizos360.com · Okafor &amp; Lane
            </span>
          </div>

          <div role="tablist" aria-label="Dashboard preview tabs" className="flex items-center gap-1 rounded-lg bg-card p-0.5 ring-1 ring-border">
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  tab === t ? 'bg-secondary text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 p-4 sm:p-5">
          {tab === 'Overview' ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-border bg-background p-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[11px] font-medium">Clients</span>
                    <UsersRound className="size-3.5 text-primary" aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-foreground">
                    <AnimatedCounter value={248} />
                  </p>
                  <span className="font-mono text-[10px] font-medium text-primary">+6.4% mo</span>
                </div>

                <div className="rounded-xl border border-border bg-background p-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[11px] font-medium">Active Projects</span>
                    <FolderKanban className="size-3.5 text-primary" aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-foreground">
                    <AnimatedCounter value={36} />
                  </p>
                  <span className="font-mono text-[10px] font-medium text-primary">4 kicked off</span>
                </div>

                <div className="rounded-xl border border-border bg-background p-3">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-[11px] font-medium">Monthly Rev</span>
                    <ReceiptText className="size-3.5 text-gold-foreground" aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 text-xl font-semibold tracking-tight text-foreground">
                    <AnimatedCounter value={184320} prefix="$" />
                  </p>
                  <span className="font-mono text-[10px] font-medium text-primary">+9.1% vs Nov</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.35fr_1fr]">
                <div className="flex flex-col justify-between rounded-xl border border-border bg-background p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Recognized Revenue</span>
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
                  <div key={proj.name} className="grid grid-cols-[1fr_96px_34px] items-center gap-3 text-xs">
                    <span className="truncate font-medium text-foreground">
                      {proj.name} <span className="text-muted-foreground">· {proj.client}</span>
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <span className={cn('block h-full rounded-full', proj.tone)} style={{ width: `${proj.pct}%` }} />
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
                { company: 'Brightwater Health', contact: 'Naledi Dube', status: 'Active', val: '$96,000' },
                { company: 'Halden Logistics', contact: 'Marcus Halden', status: 'Active', val: '$148,000' },
                { company: 'Solenne Hotels Group', contact: 'Elise Moreau', status: 'Converted', val: '$72,000' },
                { company: 'Nordvik Energy', contact: 'Sofia Lindqvist', status: 'Interested', val: '$120,000' },
              ].map((c) => (
                <div key={c.company} className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">{c.company}</p>
                    <p className="text-muted-foreground">{c.contact}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-secondary px-2 py-0.5 font-semibold text-primary">{c.status}</span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">{c.val}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {tab === 'Invoices' ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  94% Collection Rate (QTD)
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">$412,600 collected</span>
              </div>
              {[
                { num: 'INV-2418', client: 'Brightwater Health', amount: '$18,400', state: 'Paid', cls: 'bg-secondary text-primary' },
                { num: 'INV-2417', client: 'Solenne Hotels Group', amount: '$24,750', state: 'Pending', cls: 'bg-gold-soft text-gold-foreground' },
                { num: 'INV-2409', client: 'Halden Logistics', amount: '$21,300', state: 'Overdue', cls: 'bg-destructive/10 text-destructive' },
              ].map((inv) => (
                <div key={inv.num} className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-mono font-semibold text-foreground">{inv.num}</p>
                    <p className="text-muted-foreground">{inv.client}</p>
                  </div>
                  <div className="flex items-center gap-3">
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
