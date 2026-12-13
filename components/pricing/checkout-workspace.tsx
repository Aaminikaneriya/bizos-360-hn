'use client'

import { ArrowLeft, ArrowRight, Check, CreditCard, FileText, Loader2, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AuthNav } from '@/components/auth/auth-shell'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { updateDemoSession, useDemoSession } from '@/lib/demo-session'
import { getPlan, plans, type BillingCycle, type PlanId } from '@/lib/plans-data'
import { cn } from '@/lib/utils'

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none'

export function CheckoutWorkspace() {
  const router = useRouter()
  const session = useDemoSession()

  const [planId, setPlanId] = useState<PlanId>('business')
  const [billing, setBilling] = useState<BillingCycle>('yearly')
  const [workspace, setWorkspace] = useState(session.workspace)
  const [billingEmail, setBillingEmail] = useState(session.email)
  const [country, setCountry] = useState('United Kingdom')
  const [taxId, setTaxId] = useState('')
  const [method, setMethod] = useState<'invoice' | 'demo_card'>('demo_card')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const p = params.get('plan') as PlanId | null
    const b = params.get('billing') as BillingCycle | null
    if (p && plans.some((x) => x.id === p)) setPlanId(p)
    if (b === 'monthly' || b === 'yearly') setBilling(b)
  }, [])

  const plan = getPlan(planId)
  const unitPrice = billing === 'yearly' ? plan.yearlyUsd : plan.monthlyUsd
  const billedToday = billing === 'yearly' ? unitPrice * 12 : unitPrice
  const yearlySavings = (plan.monthlyUsd - plan.yearlyUsd) * 12

  function handleConfirm(e: React.FormEvent) {
    e.preventDefault()
    if (!workspace.trim()) {
      setError('Enter your workspace or company name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail.trim())) {
      setError('Enter a valid billing email address.')
      return
    }
    setError('')
    setLoading(true)

    window.setTimeout(() => {
      updateDemoSession({
        planId,
        billingCycle: billing,
        workspace: workspace.trim(),
        email: billingEmail.trim().toLowerCase(),
        signedIn: true,
      })
      router.push(`/checkout/success?plan=${planId}&billing=${billing}`)
    }, 750)
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AuthNav active="pricing" />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/pricing"
          className="inline-flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to plans
        </Link>

        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] font-semibold tracking-[0.14em] text-gold-foreground uppercase">
            Demo Subscription Checkout
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Confirm your {plan.name} plan
          </h1>
          <p className="text-sm text-muted-foreground">
            Frontend demo confirmation only — no real credit card details are collected and no charges are made.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
          <form onSubmit={handleConfirm} noValidate className="reveal flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card)">
            {error ? (
              <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                {error}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="chk-plan" className="text-xs font-semibold text-foreground">
                  Selected plan
                </label>
                <Select value={planId} onValueChange={(v) => v && setPlanId(v as PlanId)}>
                  <SelectTrigger id="chk-plan" className="h-10! w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} (${billing === 'yearly' ? p.yearlyUsd : p.monthlyUsd}/mo)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-foreground">Billing cycle</span>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-background p-1">
                  {(['monthly', 'yearly'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBilling(c)}
                      className={cn(
                        'h-8 rounded-md text-xs font-semibold capitalize transition-colors',
                        billing === c ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-border pt-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="chk-ws" className="text-xs font-semibold text-foreground">
                  Workspace / Company name
                </label>
                <input
                  id="chk-ws"
                  value={workspace}
                  onChange={(e) => setWorkspace(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="chk-email" className="text-xs font-semibold text-foreground">
                  Billing email
                </label>
                <input
                  id="chk-email"
                  type="email"
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="chk-country" className="text-xs font-semibold text-foreground">
                  Country / Region
                </label>
                <Select value={country} onValueChange={(v) => v && setCountry(v)}>
                  <SelectTrigger id="chk-country" className="h-10! w-full bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="United States">United States</SelectItem>
                    <SelectItem value="United Kingdom">United Kingdom</SelectItem>
                    <SelectItem value="Germany">Germany</SelectItem>
                    <SelectItem value="France">France</SelectItem>
                    <SelectItem value="United Arab Emirates">United Arab Emirates</SelectItem>
                    <SelectItem value="Canada">Canada</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="chk-tax" className="text-xs font-semibold text-foreground">
                  VAT / Tax ID (optional)
                </label>
                <input
                  id="chk-tax"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  placeholder="e.g. GB-384920144"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-border pt-5">
              <span className="text-xs font-semibold text-foreground">Demo billing method</span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setMethod('demo_card')}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors',
                    method === 'demo_card' ? 'border-primary bg-secondary/40' : 'border-border bg-background hover:bg-muted/50',
                  )}
                >
                  <CreditCard className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-foreground">Demo Card (Test Token)</p>
                    <p className="text-[11px] text-muted-foreground">Instant approval · No card entry</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('invoice')}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors',
                    method === 'invoice' ? 'border-primary bg-secondary/40' : 'border-border bg-background hover:bg-muted/50',
                  )}
                >
                  <FileText className="mt-0.5 size-4 shrink-0 text-gold-foreground" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-foreground">Demo Net-14 Invoice</p>
                    <p className="text-[11px] text-muted-foreground">Simulated corporate billing</p>
                  </div>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:bg-primary/90 disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Activating {plan.name} plan…
                </>
              ) : (
                <>
                  Confirm Demo Subscription
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <aside className="reveal flex h-fit flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card)" style={{ animationDelay: '100ms' }}>
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">{plan.name} Plan</h2>
                <p className="text-xs text-muted-foreground">{plan.seats}</p>
              </div>
              <span className="rounded-full bg-gold-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-gold-foreground capitalize">
                {billing}
              </span>
            </div>

            <ul className="flex flex-col gap-2.5 text-xs">
              {plan.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2 text-foreground">
                  <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Monthly equivalent</span>
                <span className="font-mono tabular-nums">${unitPrice} USD</span>
              </div>
              {billing === 'yearly' && yearlySavings > 0 ? (
                <div className="flex justify-between text-xs text-primary">
                  <span>Annual 20% discount</span>
                  <span className="font-mono font-semibold tabular-nums">−${yearlySavings} USD</span>
                </div>
              ) : null}
              <div className="mt-2 flex justify-between border-t border-border pt-3 text-base font-semibold text-foreground">
                <span>Demo total</span>
                <span className="font-mono text-primary tabular-nums">${billedToday} USD</span>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-muted/50 px-3.5 py-2.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
              Simulated demo order — updates your Settings billing status locally.
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
