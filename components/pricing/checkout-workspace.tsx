'use client'

import { AlertCircle, ArrowLeft, ArrowRight, Check, Loader2, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AuthNav } from '@/components/auth/auth-shell'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { refreshSession, useSession } from '@/lib/client/session'
import { getPlan, plans, type BillingCycle, type PlanId } from '@/lib/plans-data'
import { cn } from '@/lib/utils'

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none'

export function CheckoutWorkspace() {
  const router = useRouter()
  const session = useSession()

  const [planId, setPlanId] = useState<PlanId>('business')
  const [billing, setBilling] = useState<BillingCycle>('yearly')
  const [workspace, setWorkspace] = useState('')
  const [billingEmail, setBillingEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [stripeConfigured, setStripeConfigured] = useState<boolean | null>(null)
  const [error, setError] = useState('')
  const [canceledNotice, setCanceledNotice] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const p = params.get('plan') as PlanId | null
    const b = params.get('billing') as BillingCycle | null
    if (p && plans.some((x) => x.id === p)) setPlanId(p)
    if (b === 'monthly' || b === 'yearly') setBilling(b)
    if (params.get('canceled') === '1') setCanceledNotice(true)

    apiFetch<{ stripeConfigured: boolean }>('/api/billing/status')
      .then((res) => setStripeConfigured(res.stripeConfigured))
      .catch(() => setStripeConfigured(false))
  }, [])

  const effectiveWorkspace = workspace || session.workspace?.name || ''
  const effectiveEmail = billingEmail || session.workspace?.billingEmail || session.user?.email || ''
  const plan = getPlan(planId)
  const unitPrice = billing === 'yearly' ? plan.yearlyUsd : plan.monthlyUsd
  const billedToday = billing === 'yearly' ? unitPrice * 12 : unitPrice
  const yearlySavings = (plan.monthlyUsd - plan.yearlyUsd) * 12

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault()
    if (!effectiveWorkspace.trim()) {
      setError('Enter your workspace or company name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(effectiveEmail.trim())) {
      setError('Enter a valid billing email address.')
      return
    }
    setError('')
    setLoading(true)

    try {
      const res = await apiFetch<{
        mode: 'free_activated' | 'stripe_checkout'
        checkoutUrl?: string
      }>('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({
          planId,
          billingCycle: billing,
          workspaceName: effectiveWorkspace.trim(),
          billingEmail: effectiveEmail.trim().toLowerCase(),
        }),
      })

      if (res.mode === 'free_activated') {
        await refreshSession(true)
        router.push(`/checkout/success?plan=free&billing=monthly`)
      } else if (res.mode === 'stripe_checkout' && res.checkoutUrl) {
        window.location.href = res.checkoutUrl
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Checkout could not be started.')
    } finally {
      setLoading(false)
    }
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
            Subscription Billing
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Confirm your {plan.name} plan
          </h1>
          <p className="text-sm text-muted-foreground">
            Paid upgrades use Stripe Checkout in test mode and confirm exclusively via verified Stripe webhooks.
          </p>
        </div>

        {canceledNotice ? (
          <div className="rounded-xl border border-gold/40 bg-gold-soft/50 px-4 py-3 text-xs font-medium text-gold-foreground">
            Stripe checkout was canceled. Your existing subscription remains unchanged.
          </div>
        ) : null}

        {planId !== 'free' && stripeConfigured === false ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-gold/40 bg-gold-soft/60 px-4 py-3 text-xs text-gold-foreground">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Stripe test-mode credentials not configured</p>
              <p className="mt-0.5">
                Set <code className="font-mono">STRIPE_SECRET_KEY</code> and <code className="font-mono">STRIPE_WEBHOOK_SECRET</code> in{' '}
                <code className="font-mono">.env.local</code> to enable paid Stripe Checkout. You can activate the Free plan immediately without Stripe.
              </p>
            </div>
          </div>
        ) : null}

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
                  value={effectiveWorkspace}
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
                  value={effectiveEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  className={inputClass}
                />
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
                  {planId === 'free' ? 'Activating Free plan…' : 'Creating Stripe Checkout session…'}
                </>
              ) : (
                <>
                  {planId === 'free' ? 'Activate Free Plan' : 'Continue to Stripe Checkout'}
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
                <span>Total due</span>
                <span className="font-mono text-primary tabular-nums">${billedToday} USD</span>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-muted/50 px-3.5 py-2.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
              Subscription activates only after server/webhook verification.
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
