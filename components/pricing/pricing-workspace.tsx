'use client'

import { ArrowRight, Check, Minus, ShieldCheck, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { AuthNav } from '@/components/auth/auth-shell'
import { useSession } from '@/lib/client/session'
import { comparisonRows, plans, type BillingCycle } from '@/lib/plans-data'
import { cn } from '@/lib/utils'

export function PricingWorkspace() {
  const session = useSession()
  const [cycle, setCycle] = useState<BillingCycle>(session.subscription?.billingCycle ?? 'yearly')

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AuthNav active="pricing" />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <section className="reveal flex flex-col items-center gap-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold-soft px-3.5 py-1 font-mono text-[11px] font-semibold tracking-[0.12em] text-gold-foreground uppercase">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Transparent USD Pricing
          </span>
          <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl lg:text-[42px]">
            Choose the right plan for your organization
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
            Start free or upgrade via Stripe test-mode Checkout with verified webhook activation.
          </p>

          <div
            role="group"
            aria-label="Billing interval"
            className="mt-3 inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-(--shadow-card)"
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
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold',
                  cycle === 'yearly' ? 'bg-gold text-foreground' : 'bg-gold-soft text-gold-foreground',
                )}
              >
                Save 20%
              </span>
            </button>
          </div>
        </section>

        <section aria-label="Pricing plans" className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan, idx) => {
            const price = cycle === 'yearly' ? plan.yearlyUsd : plan.monthlyUsd
            const isCurrent = session.authenticated && session.subscription?.planId === plan.id
            return (
              <article
                key={plan.id}
                style={{ animationDelay: `${80 + idx * 50}ms` }}
                className={cn(
                  'reveal relative flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-(--shadow-card) transition-all duration-300 hover:-translate-y-0.5 hover:shadow-(--shadow-lift)',
                  plan.popular ? 'border-primary ring-2 ring-primary/15' : 'border-border',
                )}
              >
                {plan.popular ? (
                  <span className="absolute -top-3 right-5 rounded-full bg-gold px-3 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-foreground uppercase shadow-xs">
                    Most popular
                  </span>
                ) : null}

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold text-foreground">{plan.name}</h2>
                    {isCurrent ? (
                      <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                        Current
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] font-medium text-muted-foreground">{plan.seats}</span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{plan.tagline}</p>
                </div>

                <div className="flex items-baseline gap-1.5 border-y border-border py-4">
                  <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums">${price}</span>
                  <div className="flex flex-col text-xs text-muted-foreground">
                    <span>USD / month</span>
                    <span>{price === 0 ? 'free forever' : cycle === 'yearly' ? 'billed annually' : 'billed monthly'}</span>
                  </div>
                </div>

                <ul className="flex flex-1 flex-col gap-2.5 text-sm">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="text-[13px] leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={`/checkout?plan=${plan.id}&billing=${cycle}`}
                  className={cn(
                    'mt-2 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all',
                    plan.popular
                      ? 'bg-primary text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90'
                      : 'border border-border bg-background text-foreground hover:border-primary/40 hover:bg-secondary/50',
                  )}
                >
                  {isCurrent ? 'Manage / Switch' : plan.cta}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </article>
            )
          })}
        </section>

        <section aria-label="Feature comparison" className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          <header className="border-b border-border px-6 py-5">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Feature comparison</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Side-by-side breakdown across Free, Starter, Professional and Business.</p>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 font-mono text-[10px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
                  <th className="py-3 pr-4 pl-6">Capability</th>
                  <th className="px-4 py-3 text-center">Free</th>
                  <th className="px-4 py-3 text-center">Starter</th>
                  <th className="px-4 py-3 text-center">Professional</th>
                  <th className="py-3 pr-6 pl-4 text-center text-primary">Business</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {comparisonRows.map((row) => (
                  <tr key={row.feature} className="hover:bg-background/60">
                    <td className="py-3.5 pr-4 pl-6">
                      <span className="font-medium text-foreground">{row.feature}</span>
                      <span className="ml-2 font-mono text-[10px] text-muted-foreground uppercase">{row.category}</span>
                    </td>
                    {row.values.map((val, idx) => (
                      <td key={`${row.feature}-${idx}`} className={cn('px-4 py-3.5 text-center', idx === 3 && 'bg-secondary/20')}>
                        {typeof val === 'boolean' ? (
                          val ? (
                            <Check className="mx-auto size-4 text-primary" aria-label="Included" />
                          ) : (
                            <Minus className="mx-auto size-4 text-muted-foreground/50" aria-label="Not included" />
                          )
                        ) : (
                          <span className="font-mono text-xs font-semibold text-foreground">{val}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-primary p-6 text-primary-foreground shadow-(--shadow-card) sm:flex-row sm:items-center sm:p-8">
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Ready to explore the workspace?
            </span>
            <h2 className="text-xl font-semibold tracking-tight">Jump straight into your BizOS 360 dashboard</h2>
            <p className="text-sm text-primary-foreground/80">Sign in to access your MongoDB-backed workspace.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-xl bg-card px-4 text-sm font-semibold text-foreground hover:bg-secondary"
            >
              Sign in
            </Link>
            <Link
              href="/overview"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gold px-4 text-sm font-semibold text-foreground hover:opacity-95"
            >
              Open Dashboard
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  )
}
