'use client'

import { AlertTriangle, ArrowLeft, ArrowRight, Info, Loader2, MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { apiFetch, ApiClientError } from '@/lib/client/api'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputClass =
  'h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none aria-invalid:border-destructive aria-invalid:ring-destructive/10'

export function ForgotPasswordForm() {
  const [step, setStep] = useState<'request' | 'sent'>('request')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [deliveryInfo, setDeliveryInfo] = useState<{
    sent: boolean
    configured: boolean
    devMode: boolean
    devOtp?: string
    devToken?: string
    message: string
  } | null>(null)

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault()
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Enter the email address associated with your workspace.')
      return
    }
    setError('')
    setLoading(true)
    try {
      const res = await apiFetch<{
        emailDelivery: {
          sent: boolean
          configured: boolean
          devMode: boolean
          devOtp?: string
          devToken?: string
          message: string
        }
      }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      })
      setDeliveryInfo(res.emailDelivery)
      setStep('sent')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to process request.')
    } finally {
      setLoading(false)
    }
  }

  const resetParams = new URLSearchParams({ email: email.trim().toLowerCase() })
  if (deliveryInfo?.devMode && deliveryInfo.devOtp) {
    resetParams.set('devOtp', deliveryInfo.devOtp)
  }
  if (deliveryInfo?.devMode && deliveryInfo.devToken) {
    resetParams.set('token', deliveryInfo.devToken)
  }

  return (
    <div className="reveal rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8">
      {step === 'request' ? (
        <>
          <div className="flex flex-col gap-2">
            <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-gold-foreground uppercase">Account Recovery</p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Reset your password</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Enter your work email and we&apos;ll send a secure reset link and recovery code.
            </p>
          </div>

          <form onSubmit={handleRequest} noValidate className="mt-6 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="fp-email" className="text-xs font-semibold text-foreground">
                Work email
              </label>
              <input
                id="fp-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (error) setError('')
                }}
                placeholder="name@company.com"
                aria-invalid={Boolean(error)}
                className={inputClass}
              />
              {error ? <p className="text-xs text-destructive">{error}</p> : null}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90 disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Sending reset email…
                </>
              ) : (
                <>
                  Send reset link
                  <ArrowRight className="size-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </>
      ) : (
        <div className="flex flex-col gap-5">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <MailCheck className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {deliveryInfo?.sent ? 'Check your email' : 'Password recovery status'}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">{deliveryInfo?.message}</p>
          </div>

          {deliveryInfo && !deliveryInfo.sent && !deliveryInfo.devMode ? (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-xs text-destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                No external email was sent. {deliveryInfo.message}
              </span>
            </div>
          ) : null}

          {deliveryInfo?.devMode && deliveryInfo.devOtp ? (
            <div className="flex items-start gap-2 rounded-xl border border-gold/40 bg-gold-soft/60 px-3.5 py-3 text-xs text-gold-foreground">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Development Mode (RESEND_API_KEY not configured)</p>
                <p className="mt-0.5">
                  No real email was sent. Reset OTP: <span className="font-mono font-bold text-foreground">{deliveryInfo.devOtp}</span>
                </p>
              </div>
            </div>
          ) : null}

          {deliveryInfo && (deliveryInfo.sent || deliveryInfo.devMode) ? (
            <Link
              href={`/reset-password?${resetParams.toString()}`}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:bg-primary/90"
            >
              Continue to reset password
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setStep('request')}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Try again
            </button>
          )}
        </div>
      )}

      <div className="mt-6 flex items-center justify-between border-t border-border pt-5 text-xs text-muted-foreground">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to Sign in
        </Link>
        <Link href="/signup" className="hover:text-foreground">
          Create account
        </Link>
      </div>
    </div>
  )
}
