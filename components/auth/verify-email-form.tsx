'use client'

import { AlertTriangle, ArrowRight, CheckCircle2, Info, Loader2, MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { refreshSession } from '@/lib/client/session'

export function VerifyEmailForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [devOtp, setDevOtp] = useState<string | null>(null)
  const [deliveryWarning, setDeliveryWarning] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [verifyingToken, setVerifyingToken] = useState(false)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    queueMicrotask(() => {
      const params = new URLSearchParams(window.location.search)
      const pEmail = params.get('email') || ''
      const pOtp = params.get('devOtp')
      const pToken = params.get('token')
      const pWarning = params.get('deliveryWarning')

      if (pEmail) setEmail(pEmail)
      if (pOtp) setDevOtp(pOtp)
      if (pWarning) setDeliveryWarning(pWarning)

      if (pToken) {
        setVerifyingToken(true)
        setError('')
        apiFetch<{ verified: boolean }>('/api/auth/verify-otp', {
          method: 'POST',
          body: JSON.stringify({
            token: pToken,
            ...(pEmail ? { email: pEmail } : {}),
          }),
        })
          .then(async () => {
            await refreshSession(true)
            setVerified(true)
            setStatusMsg('Email verified successfully via verification link.')
            window.setTimeout(() => router.push('/overview'), 1200)
          })
          .catch((err) => {
            setError(err instanceof ApiClientError ? err.message : 'Verification link is invalid or expired.')
          })
          .finally(() => {
            setVerifyingToken(false)
          })
      }
    })
  }, [router])

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    if (loading || verified) return
    if (!email.trim()) {
      setError('Enter your registered work email address.')
      return
    }
    const cleaned = code.replace(/\D/g, '')
    if (cleaned.length !== 6) {
      setError('Enter the 6-digit verification code.')
      return
    }
    setError('')
    setLoading(true)
    try {
      await apiFetch('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: cleaned,
        }),
      })
      await refreshSession(true)
      setVerified(true)
      router.push('/overview')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Verification failed.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    if (resending) return
    if (!email.trim()) {
      setError('Enter your registered email address before resending.')
      return
    }
    setResending(true)
    setError('')
    setStatusMsg(null)
    setDeliveryWarning(null)
    try {
      const res = await apiFetch<{
        alreadyVerified?: boolean
        emailDelivery?: { sent: boolean; configured: boolean; devMode: boolean; devOtp?: string; message: string }
      }>('/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      })
      if (res.alreadyVerified) {
        setStatusMsg('This email address is already verified. You can sign in directly.')
        return
      }
      if (res.emailDelivery?.devMode && res.emailDelivery.devOtp) {
        setDevOtp(res.emailDelivery.devOtp)
        setDeliveryWarning(res.emailDelivery.message)
      } else if (!res.emailDelivery?.sent) {
        setDevOtp(null)
        setDeliveryWarning(res.emailDelivery?.message || 'Verification email could not be sent.')
      } else {
        setDevOtp(null)
        setStatusMsg(res.emailDelivery.message)
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to resend verification email.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="reveal rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8">
      <div className="flex flex-col gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
          <MailCheck className="size-6" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-gold-foreground uppercase">
          Email Verification
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Verify your work email</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Click the verification link sent to your inbox, or enter your 6-digit verification code below.
        </p>
      </div>

      {verifyingToken ? (
        <div role="status" className="mt-5 flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-3.5 py-3 text-xs font-medium text-foreground">
          <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
          Validating verification link…
        </div>
      ) : null}

      {deliveryWarning ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-gold/40 bg-gold-soft/60 px-3.5 py-3 text-xs text-gold-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{deliveryWarning}</span>
        </div>
      ) : null}

      {devOtp ? (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-gold/40 bg-gold-soft/60 px-3.5 py-3 text-xs">
          <div className="flex items-start gap-2 text-gold-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Development OTP Available</p>
              <p className="mt-0.5">
                Use code: <span className="font-mono font-bold text-foreground">{devOtp}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCode(devOtp)}
            className="shrink-0 rounded-md bg-card px-2 py-1 font-mono text-[11px] font-semibold text-foreground hover:bg-muted"
          >
            Fill
          </button>
        </div>
      ) : null}

      {statusMsg ? (
        <p role="status" className="mt-4 rounded-xl border border-primary/20 bg-secondary px-3.5 py-2.5 text-xs font-medium text-primary">
          {statusMsg}
        </p>
      ) : null}

      {verified ? (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-primary/25 bg-secondary px-3.5 py-2.5 text-xs font-semibold text-primary"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Email verified! Entering your workspace…
        </div>
      ) : null}

      <form onSubmit={handleVerify} noValidate className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="verify-email" className="text-xs font-semibold text-foreground">
            Work email
          </label>
          <input
            id="verify-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="verify-code" className="text-xs font-semibold text-foreground">
            6-digit verification code
          </label>
          <input
            id="verify-code"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
              if (error) setError('')
            }}
            placeholder="000000"
            aria-invalid={Boolean(error)}
            className="h-12 w-full rounded-xl border border-border bg-background px-4 text-center font-mono text-xl font-semibold tracking-[0.35em] text-foreground transition-all placeholder:text-muted-foreground/50 focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
          />
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>

        <button
          type="submit"
          disabled={loading || verified}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:bg-primary/90 disabled:opacity-70"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Verifying…
            </>
          ) : (
            <>
              Verify &amp; Open Dashboard
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </button>

        <button
          type="button"
          disabled={resending || verified}
          onClick={handleResend}
          className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-60"
        >
          {resending ? 'Sending verification email…' : 'Resend verification email'}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between border-t border-border pt-5 text-xs text-muted-foreground">
        <Link href="/signup" className="hover:text-foreground">
          ← Back to Sign up
        </Link>
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in instead
        </Link>
      </div>
    </div>
  )
}
