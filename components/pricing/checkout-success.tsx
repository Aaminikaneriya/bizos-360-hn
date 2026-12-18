'use client'

import { ArrowRight, CheckCircle2, Clock3, Settings, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { AuthNav } from '@/components/auth/auth-shell'
import { apiFetch } from '@/lib/client/api'
import { refreshSession, useSession } from '@/lib/client/session'
import { getPlan, type BillingCycle, type PlanId } from '@/lib/plans-data'

type BillingStatusPayload = {
  subscription: {
    planId: PlanId
    billingCycle: BillingCycle
    status: string
    seatLimit: number
  }
}

export function CheckoutSuccessView() {
  const session = useSession()
  const [sub, setSub] = useState<BillingStatusPayload['subscription'] | null>(null)

  useEffect(() => {
    apiFetch<BillingStatusPayload>('/api/billing/status')
      .then((res) => {
        setSub(res.subscription)
        void refreshSession(true)
      })
      .catch(() => null)
  }, [])

  const effectivePlanId = sub?.planId || session.subscription?.planId || 'free'
  const effectiveBilling = sub?.billingCycle || session.subscription?.billingCycle || 'monthly'
  const effectiveStatus = sub?.status || session.subscription?.status || 'active'
  const plan = getPlan(effectivePlanId)
  const rate = effectiveBilling === 'yearly' ? plan.yearlyUsd : plan.monthlyUsd
  const isConfirmed = effectiveStatus === 'active' || effectiveStatus === 'trialing'

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AuthNav active="pricing" />

      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-12 sm:px-6">
        <div className="reveal flex w-full flex-col gap-6 rounded-3xl border border-border bg-card p-7 shadow-(--shadow-lift) sm:p-10">
          <div className="flex items-center justify-between gap-4">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
              {isConfirmed ? (
                <CheckCircle2 className="size-8" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Clock3 className="size-8" strokeWidth={1.75} aria-hidden="true" />
              )}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 font-mono text-[11px] font-semibold text-gold-foreground capitalize">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Status: {effectiveStatus}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {isConfirmed ? `BizOS 360 ${plan.name} is active` : 'Awaiting Stripe webhook confirmation'}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {isConfirmed ? (
                <>
                  Workspace <span className="font-semibold text-foreground">{session.workspace?.name || 'your workspace'}</span> is active on the{' '}
                  <span className="font-semibold text-primary">{plan.name}</span> plan ({effectiveBilling}).
                </>
              ) : (
                'Stripe payment confirmation is pending from /api/billing/webhook before upgrading plan limits.'
              )}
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
              <dt className="text-xs text-muted-foreground">Status</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-foreground capitalize">{effectiveStatus}</dd>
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
