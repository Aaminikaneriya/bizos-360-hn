'use client'

import { ArrowRight, CheckCircle2, Settings, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { AuthNav } from '@/components/auth/auth-shell'
import { useDemoSession } from '@/lib/demo-session'
import { getPlan, type BillingCycle, type PlanId } from '@/lib/plans-data'

export function CheckoutSuccessView() {
  const session = useDemoSession()
  const [planId, setPlanId] = useState<PlanId>(session.planId)
  const [billing, setBilling] = useState<BillingCycle>(session.billingCycle)
  const [refCode] = useState('SUB-DEMO-2026-841')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const p = params.get('plan') as PlanId | null
    const b = params.get('billing') as BillingCycle | null
    if (p) setPlanId(p)
    if (b === 'monthly' || b === 'yearly') setBilling(b)
  }, [])

  const plan = getPlan(planId)
  const rate = billing === 'yearly' ? plan.yearlyUsd : plan.monthlyUsd

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AuthNav active="pricing" />

      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-12 sm:px-6">
        <div className="reveal flex w-full flex-col gap-6 rounded-3xl border border-border bg-card p-7 shadow-(--shadow-lift) sm:p-10">
          <div className="flex items-center justify-between gap-4">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
              <CheckCircle2 className="size-8" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 font-mono text-[11px] font-semibold text-gold-foreground">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Demo Subscription Active
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Welcome to BizOS 360 {plan.name}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Your workspace <span className="font-semibold text-foreground">{session.workspace}</span> is now running on the{' '}
              <span className="font-semibold text-primary">{plan.name}</span> plan ({billing} billing, demo mode).
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-4 rounded-2xl border border-border bg-background p-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Plan &amp; Seats</dt>
              <dd className="mt-0.5 font-semibold text-foreground">
                {plan.name} · {plan.seats}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Rate</dt>
              <dd className="mt-0.5 font-mono font-semibold text-primary tabular-nums">${rate} USD/mo</dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-xs text-muted-foreground">Demo Reference</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-foreground">{refCode}</dd>
            </div>
          </dl>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/overview"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:bg-primary/90"
            >
              Open Overview Dashboard
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/settings"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              <Settings className="size-4" aria-hidden="true" />
              Billing in Settings
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
