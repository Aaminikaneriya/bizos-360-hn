'use client'

import { ArrowRight, CheckCircle2, Loader2, MailCheck, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { updateDemoSession, useDemoSession } from '@/lib/demo-session'

const DEMO_CODE = '482910'

export function VerifyEmailForm() {
  const router = useRouter()
  const session = useDemoSession()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [resent, setResent] = useState(false)
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState('')

  function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    if (loading || verified) return
    const cleaned = code.replace(/\D/g, '')
    if (cleaned.length !== 6) {
      setError('Enter the 6-digit demo verification code.')
      return
    }
    setError('')
    setLoading(true)
    window.setTimeout(() => {
      updateDemoSession({ verified: true, signedIn: true })
      setLoading(false)
      setVerified(true)
      window.setTimeout(() => {
        router.push('/overview')
      }, 650)
    }, 600)
  }

  return (
    <div className="reveal rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8">
      <div className="flex flex-col gap-3">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
          <MailCheck className="size-6" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-gold-foreground uppercase">
          Email Verification (Demo)
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Verify your work email</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          In a live environment, a 6-digit code would be emailed to{' '}
          <span className="font-semibold text-foreground">{session.email}</span>. Use the demo code below to confirm your workspace.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          setCode(DEMO_CODE)
          setError('')
        }}
        className="mt-5 flex w-full items-center justify-between gap-3 rounded-xl border border-gold/40 bg-gold-soft/55 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-gold-soft"
      >
        <span className="flex items-center gap-2 font-medium text-gold-foreground">
          <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          Auto-fill demo verification code ({DEMO_CODE})
        </span>
        <span className="font-mono font-semibold text-foreground">Fill →</span>
      </button>

      {resent ? (
        <p role="status" className="mt-4 rounded-xl border border-primary/20 bg-secondary px-3.5 py-2 text-xs font-medium text-primary">
          Demo verification code refreshed ({DEMO_CODE}).
        </p>
      ) : null}

      {verified ? (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-primary/25 bg-secondary px-3.5 py-2.5 text-xs font-semibold text-primary"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Email verified! Entering {session.workspace}…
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
            placeholder="482910"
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
          onClick={() => setResent(true)}
          className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted"
        >
          Resend demo code
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between border-t border-border pt-5 text-xs text-muted-foreground">
        <Link href="/signup" className="hover:text-foreground">
          ← Change email
        </Link>
        <Link href="/overview" className="font-medium text-primary hover:underline">
          Skip to demo dashboard
        </Link>
      </div>
    </div>
  )
}
