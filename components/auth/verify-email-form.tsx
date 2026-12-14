'use client'

import { ArrowRight, CheckCircle2, Loader2, MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { refreshSession, useSession } from '@/lib/client/session'

export function VerifyEmailForm() {
  const router = useRouter()
  const session = useSession()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const pEmail = params.get('email')
    if (pEmail) setEmail(pEmail)
  }, [])

  const targetEmail = email || session.user?.email || ''

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    if (loading || verified) return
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
          ...(targetEmail ? { email: targetEmail } : {}),
          otp: cleaned,
        }),
      })
      await refreshSession(true)
      setVerified(true)
      router.push('/onboarding')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Verification failed.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    if (resending) return
    setResending(true)
    setError('')
    setStatusMsg(null)
    try {
      const res = await apiFetch<{
        alreadyVerified?: boolean
        emailDelivery?: { sent: boolean; message: string }
      }>('/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify(targetEmail ? { email: targetEmail } : {}),
      })
      if (res.alreadyVerified) {
        await refreshSession(true)
        router.push('/onboarding')
        return
      }
      setStatusMsg(res.emailDelivery?.message || 'A new verification code has been sent.')
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to resend code.')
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
          Enter the 6-digit OTP issued for{' '}
          <span className="font-semibold text-foreground">{targetEmail || 'your account'}</span>.
        </p>
      </div>

      {statusMsg ? (
        <p role="status" className="mt-4 rounded-xl border border-primary/20 bg-secondary px-3.5 py-2 text-xs font-medium text-primary">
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
          disabled={resending}
          onClick={handleResend}
          className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-60"
        >
          {resending ? 'Sending new code…' : 'Resend verification code'}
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
