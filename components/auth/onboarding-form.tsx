'use client'

import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { refreshSession, useSession } from '@/lib/client/session'
import { cn } from '@/lib/utils'

const inputClass =
  'h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none aria-invalid:border-destructive aria-invalid:ring-destructive/10'

const INDUSTRIES = [
  'Agency & Consulting',
  'Software & IT Services',
  'Retail & E-commerce',
  'Manufacturing',
  'Healthcare',
  'Logistics',
  'Hospitality',
  'Legal & Finance',
  'Other',
]

const TEAM_SIZES = ['1-5', '6-20', '21-50', '51-200', '200+'] as const

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AED', 'AUD', 'CAD', 'SGD']

function browserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function OnboardingForm() {
  const router = useRouter()
  const session = useSession()

  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('')
  const [teamSize, setTeamSize] = useState<(typeof TEAM_SIZES)[number]>('1-5')
  const [currency, setCurrency] = useState('USD')
  const [timezone] = useState(browserTimezone)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [prefilled, setPrefilled] = useState(false)

  useEffect(() => {
    if (session.loading) return
    if (!session.authenticated) {
      router.replace('/login')
      return
    }
    if (session.user && !session.user.emailVerified) {
      router.replace(`/verify-email?email=${encodeURIComponent(session.user.email)}`)
      return
    }
    if (session.workspace?.onboardingCompleted !== false) {
      router.replace('/overview')
      return
    }
    if (!prefilled && session.workspace) {
      setName(session.workspace.name ?? '')
      if (session.workspace.locale?.currency) setCurrency(session.workspace.locale.currency)
      setPrefilled(true)
    }
  }, [session, router, prefilled])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (name.trim().length < 2) return setError('Workspace name must be at least 2 characters.')
    if (!industry) return setError('Choose the industry that best describes your business.')

    setLoading(true)
    try {
      await apiFetch('/api/onboarding', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), industry, teamSize, currency, timezone }),
      })
      await refreshSession(true)
      router.replace('/overview')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not save your workspace. Please try again.')
      setLoading(false)
    }
  }

  if (session.loading || session.workspace?.onboardingCompleted !== false) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-border bg-card p-10" role="status">
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Loading workspace</span>
      </div>
    )
  }

  return (
    <div className="reveal rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8">
      <div className="flex flex-col gap-2">
        <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-gold-foreground uppercase">Final step</p>
        <h1 className="text-2xl font-semibold tracking-tight text-balance text-foreground sm:text-[28px]">
          Tell us about your business
        </h1>
        <p className="text-sm leading-relaxed text-pretty text-muted-foreground">
          We use this to tailor your dashboard, invoices, and reports. You can change it later in Settings.
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="onb-name" className="text-xs font-semibold text-foreground">
            Workspace name
          </label>
          <input
            id="onb-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="organization"
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="onb-industry" className="text-xs font-semibold text-foreground">
            Industry
          </label>
          <select
            id="onb-industry"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className={cn(inputClass, !industry && 'text-muted-foreground')}
          >
            <option value="" disabled>
              Select an industry
            </option>
            {INDUSTRIES.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-xs font-semibold text-foreground">Team size</legend>
          <div className="flex flex-wrap gap-2">
            {TEAM_SIZES.map((size) => (
              <label
                key={size}
                className={cn(
                  'flex h-10 cursor-pointer items-center rounded-xl border px-4 text-sm font-medium transition-colors has-focus-visible:ring-4 has-focus-visible:ring-secondary',
                  teamSize === size
                    ? 'border-primary bg-secondary text-primary'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground',
                )}
              >
                <input
                  type="radio"
                  name="team-size"
                  value={size}
                  checked={teamSize === size}
                  onChange={() => setTeamSize(size)}
                  className="sr-only"
                />
                {size}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="onb-currency" className="text-xs font-semibold text-foreground">
              Billing currency
            </label>
            <select
              id="onb-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className={inputClass}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-foreground">Timezone</span>
            <p className="flex h-11 items-center rounded-xl border border-border bg-muted px-3.5 text-sm text-muted-foreground">
              {timezone}
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {loading ? 'Setting up workspace…' : 'Go to dashboard'}
          {loading ? null : <ArrowRight className="size-4" aria-hidden="true" />}
        </button>
      </form>
    </div>
  )
}
