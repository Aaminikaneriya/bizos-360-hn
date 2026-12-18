'use client'

import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const inputClass =
  'h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none'

export function ResetPasswordForm() {
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    queueMicrotask(() => {
      const params = new URLSearchParams(window.location.search)
      const paramEmail = params.get('email')
      const paramToken = params.get('token')
      const devOtp = params.get('devOtp')
      if (paramEmail) setEmail(paramEmail)
      if (paramToken) setToken(paramToken)
      if (devOtp) setOtp(devOtp)
    })
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!token) {
      if (!email.trim()) {
        setError('Email address is required.')
        return
      }
      if (!/^\d{6}$/.test(otp.trim())) {
        setError('Enter the 6-digit reset code.')
        return
      }
    }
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
    try {
      const payload = token
        ? {
            token,
            ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
            newPassword,
            confirmPassword,
          }
        : {
            email: email.trim().toLowerCase(),
            otp: otp.trim(),
            newPassword,
            confirmPassword,
          }

      const res = await apiFetch<{ email: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (res.email) setEmail(res.email)
      setDone(true)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to reset password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="reveal rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8">
      {done ? (
        <div className="flex flex-col gap-5">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
            <CheckCircle2 className="size-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Password updated</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Your password for <span className="font-semibold text-foreground">{email || 'your account'}</span> has been reset.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:bg-primary/90"
          >
            Continue to Sign in
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <span className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary">
              <KeyRound className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="mt-1 font-mono text-[11px] font-medium tracking-[0.14em] text-gold-foreground uppercase">
              Set New Password
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Reset password</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {token
                ? 'Your secure recovery link is attached. Choose a new password below.'
                : 'Enter your 6-digit recovery code and choose a new password.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
            {error ? (
              <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                {error}
              </p>
            ) : null}

            {!token ? (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="rp-email" className="text-xs font-semibold text-foreground">
                    Work email
                  </label>
                  <input
                    id="rp-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className={inputClass}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="rp-otp" className="text-xs font-semibold text-foreground">
                    6-digit reset OTP
                  </label>
                  <input
                    id="rp-otp"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className={cn(inputClass, 'font-mono tracking-[0.25em]')}
                  />
                </div>
              </>
            ) : email ? (
              <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                Resetting password for <strong className="text-foreground">{email}</strong>
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="rp-new" className="text-xs font-semibold text-foreground">
                New password
              </label>
              <div className="relative">
                <input
                  id="rp-new"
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
              <label htmlFor="rp-confirm" className="text-xs font-semibold text-foreground">
                Confirm password
              </label>
              <div className="relative">
                <input
                  id="rp-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Re-enter new password"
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
                'Update Password'
              )}
            </button>
          </form>
        </>
      )}

      <div className="mt-6 flex items-center justify-between border-t border-border pt-5 text-xs text-muted-foreground">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to Sign in
        </Link>
        <Link href="/forgot-password" className="hover:text-foreground">
          Request another link
        </Link>
      </div>
    </div>
  )
}
