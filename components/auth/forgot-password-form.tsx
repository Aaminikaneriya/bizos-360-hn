'use client'

import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, MailCheck } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { cn } from '@/lib/utils'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputClass =
  'h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none aria-invalid:border-destructive aria-invalid:ring-destructive/10'

type Step = 'request' | 'sent' | 'reset' | 'done'

export function ForgotPasswordForm() {
  const [step, setStep] = useState<Step>('request')
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [resent, setResent] = useState(false)
  const [error, setError] = useState('')

  function handleRequest(e: React.FormEvent) {
    e.preventDefault()
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Enter the email address associated with your workspace.')
      return
    }
    setError('')
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      setStep('sent')
    }, 650)
  }

  function handleReset(e: React.FormEvent) {
    e.preventDefault()
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setError('')
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      setStep('done')
    }, 700)
  }

  return (
    <div className="reveal rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8">
      {step === 'request' ? (
        <>
          <div className="flex flex-col gap-2">
            <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-gold-foreground uppercase">Account Recovery</p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Reset your password</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Enter your work email and we&apos;ll send instructions to set a new password.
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
                  Sending reset link…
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
      ) : null}

      {step === 'sent' ? (
        <div className="flex flex-col gap-5">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <MailCheck className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Check your inbox</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We&apos;ve sent a password recovery link to <span className="font-semibold text-foreground">{email}</span>.
            </p>
          </div>

          {resent ? (
            <p className="rounded-xl border border-primary/20 bg-secondary px-3.5 py-2 text-xs font-medium text-primary">
              Recovery email resent to {email}.
            </p>
          ) : null}

          <div className="flex flex-col gap-2.5">
            <Link
              href={`/reset-password?email=${encodeURIComponent(email)}`}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:bg-primary/90"
            >
              Open reset password page
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setError('')
                setStep('reset')
              }}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted"
            >
              Reset inline right here
            </button>
            <button
              type="button"
              onClick={() => setResent(true)}
              className="inline-flex h-9 w-full items-center justify-center rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Didn&apos;t receive it? Resend demo email
            </button>
          </div>
        </div>
      ) : null}

      {step === 'reset' ? (
        <>
          <div className="flex flex-col gap-2">
            <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
              <KeyRound className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Choose a new password</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Setting a new password for <span className="font-medium text-foreground">{email}</span>.
            </p>
          </div>

          <form onSubmit={handleReset} noValidate className="mt-6 flex flex-col gap-4">
            {error ? (
              <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                {error}
              </p>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="fp-new" className="text-xs font-semibold text-foreground">
                New password
              </label>
              <div className="relative">
                <input
                  id="fp-new"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Minimum 8 characters"
                  className={cn(inputClass, 'pr-11')}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((s) => !s)}
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  {showNew ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="fp-confirm" className="text-xs font-semibold text-foreground">
                Confirm new password
              </label>
              <div className="relative">
                <input
                  id="fp-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Re-enter password"
                  className={cn(inputClass, 'pr-11')}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((s) => !s)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  {showConfirm ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:bg-primary/90 disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Updating password…
                </>
              ) : (
                'Update password'
              )}
            </button>
          </form>
        </>
      ) : null}

      {step === 'done' ? (
        <div className="flex flex-col gap-5">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <CheckCircle2 className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Password updated</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Your password has been reset. You can now sign in with your updated credentials.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:bg-primary/90"
          >
            Return to Sign in
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      <div className="mt-6 flex items-center justify-between border-t border-border pt-5 text-xs text-muted-foreground">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to Sign in
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/signup" className="hover:text-foreground">
            Sign up
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/pricing" className="hover:text-foreground">
            Pricing
          </Link>
        </div>
      </div>
    </div>
  )
}
