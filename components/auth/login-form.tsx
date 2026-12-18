'use client'

import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { refreshSession } from '@/lib/client/session'
import { cn } from '@/lib/utils'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputClass =
  'h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none aria-invalid:border-destructive aria-invalid:ring-destructive/10'

export function LoginForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{
    email?: string
    password?: string
    form?: string
    verifyEmail?: string
  }>({})
  const [success, setSuccess] = useState(false)
  const [signedOutNotice, setSignedOutNotice] = useState(false)
  const [redirectTo, setRedirectTo] = useState('/overview')

  useEffect(() => {
    queueMicrotask(() => {
      const params = new URLSearchParams(window.location.search)
      if (params.get('signedOut') === '1') setSignedOutNotice(true)
      const redir = params.get('redirect')
      if (redir && redir.startsWith('/')) setRedirectTo(redir)
    })
  }, [])

  function fillDemo() {
    setEmail('amara@okaforlane.com')
    setPassword('Password123!')
    setErrors({})
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || success) return

    const nextErrors: typeof errors = {}
    if (!EMAIL_PATTERN.test(email.trim())) nextErrors.email = 'Enter a valid work email address.'
    if (password.length < 6) nextErrors.password = 'Password must be at least 6 characters.'

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setSignedOutNotice(false)
    setLoading(true)

    try {
      await apiFetch<{ user: { email: string } }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          rememberMe,
        }),
      })
      await refreshSession(true)
      setSuccess(true)
      router.push(redirectTo)
    } catch (err) {
      if (err instanceof ApiClientError) {
        const details = err.details as { requiresVerification?: boolean; email?: string } | undefined
        setErrors({
          form: err.message,
          verifyEmail: details?.requiresVerification ? details.email || email.trim().toLowerCase() : undefined,
        })
      } else {
        setErrors({ form: 'Unable to sign in right now.' })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="reveal rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8">
      <div className="flex flex-col gap-2">
        <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-gold-foreground uppercase">Workspace Sign In</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Welcome back</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Sign in to your MongoDB-backed workspace or test with the seeded executive account.
        </p>
      </div>

      <button
        type="button"
        onClick={fillDemo}
        className="mt-5 flex w-full items-center justify-between gap-3 rounded-xl border border-gold/40 bg-gold-soft/55 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-gold-soft"
      >
        <span className="flex items-center gap-2 font-medium text-gold-foreground">
          <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          Fill seeded Owner account (amara@okaforlane.com)
        </span>
        <span className="font-mono font-semibold text-foreground">Fill →</span>
      </button>

      {signedOutNotice ? (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-muted/60 px-3.5 py-2.5 text-xs font-medium text-foreground"
        >
          You have been signed out. Sign in again to access your workspace.
        </div>
      ) : null}

      {errors.form ? (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{errors.form}</span>
          </div>
          {errors.verifyEmail ? (
            <Link
              href={`/verify-email?email=${encodeURIComponent(errors.verifyEmail)}`}
              className="w-fit font-semibold text-primary underline"
            >
              Verify email or resend verification link →
            </Link>
          ) : null}
        </div>
      ) : null}

      {success ? (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-primary/25 bg-secondary px-3.5 py-2.5 text-xs font-semibold text-primary"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Authenticated! Opening your workspace…
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="text-xs font-semibold text-foreground">
            Work email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
            }}
            placeholder="name@company.com"
            aria-invalid={Boolean(errors.email)}
            className={inputClass}
          />
          {errors.email ? <p className="text-xs text-destructive">{errors.email}</p> : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="text-xs font-semibold text-foreground">
              Password
            </label>
            <Link href="/forgot-password" className="text-xs font-semibold text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
              }}
              placeholder="Enter your password"
              aria-invalid={Boolean(errors.password)}
              className={cn(inputClass, 'pr-11')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
          {errors.password ? <p className="text-xs text-destructive">{errors.password}</p> : null}
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
          <Checkbox checked={rememberMe} onCheckedChange={(c) => setRememberMe(Boolean(c))} />
          <span className="text-xs font-medium text-muted-foreground">Remember me on this device for 30 days</span>
        </label>

        <button
          type="submit"
          disabled={loading || success}
          className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-70"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Signing in…
            </>
          ) : (
            <>
              Sign in to Workspace
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 text-center text-xs text-muted-foreground">
        <p>
          New to BizOS 360?{' '}
          <Link href="/signup" className="font-semibold text-primary hover:underline">
            Create a workspace
          </Link>
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link href="/pricing" className="hover:text-foreground">
            Compare plans
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/splash" className="hover:text-foreground">
            Replay splash intro
          </Link>
        </div>
      </div>
    </div>
  )
}
