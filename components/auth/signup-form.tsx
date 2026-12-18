'use client'

import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputClass =
  'h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none aria-invalid:border-destructive aria-invalid:ring-destructive/10'

function passwordScore(pw: string) {
  let score = 0
  if (pw.length >= 8) score++
  if (/[A-Z]/.test(pw)) score++
  if (/[0-9]/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  return score
}

export function SignupForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [agreed, setAgreed] = useState(true)
  const [loading, setLoading] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [errors, setErrors] = useState<{
    name?: string
    company?: string
    email?: string
    password?: string
    confirmPassword?: string
    agreed?: string
    form?: string
  }>({})

  const score = passwordScore(password)
  const strengthLabel = score <= 1 ? 'Weak' : score === 2 ? 'Fair' : score === 3 ? 'Good' : 'Strong'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || successMsg) return

    const next: typeof errors = {}
    if (name.trim().length < 2) next.name = 'Enter your full name.'
    if (company.trim().length < 2) next.company = 'Enter your company or workspace name.'
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Enter a valid work email address.'
    if (password.length < 8) next.password = 'Use at least 8 characters for your password.'
    if (confirmPassword !== password) next.confirmPassword = 'Passwords do not match.'
    if (!agreed) next.agreed = 'Please accept the terms to continue.'

    if (Object.keys(next).length > 0) {
      setErrors(next)
      return
    }

    setErrors({})
    setLoading(true)

    try {
      const res = await apiFetch<{
        user: { email: string }
        emailDelivery: { sent: boolean; configured: boolean; devMode: boolean; devOtp?: string; message: string }
      }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          company: company.trim(),
          email: email.trim().toLowerCase(),
          password,
          confirmPassword,
        }),
      })
      setSuccessMsg(res.emailDelivery.message)
      const params = new URLSearchParams({ email: res.user.email })
      if (res.emailDelivery.devMode && res.emailDelivery.devOtp) {
        params.set('devOtp', res.emailDelivery.devOtp)
      }
      if (!res.emailDelivery.sent) {
        params.set('deliveryWarning', res.emailDelivery.message)
      }
      router.push(`/verify-email?${params.toString()}`)
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not create workspace.'
      setErrors({ form: msg })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="reveal rounded-3xl border border-border bg-card p-6 shadow-(--shadow-card) sm:p-8">
      <div className="flex flex-col gap-2">
        <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-gold-foreground uppercase">Workspace Onboarding</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">Create your workspace</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Provision your isolated company workspace with MongoDB persistence and email verification.
        </p>
      </div>

      {errors.form ? (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          {errors.form}
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          className="mt-5 flex items-center gap-2 rounded-xl border border-primary/25 bg-secondary px-3.5 py-2.5 text-xs font-semibold text-primary"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          Account created for {company}! {successMsg}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="signup-name" className="text-xs font-semibold text-foreground">
              Full name
            </label>
            <input
              id="signup-name"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (errors.name) setErrors((p) => ({ ...p, name: undefined }))
              }}
              placeholder="Amara Okafor"
              aria-invalid={Boolean(errors.name)}
              className={inputClass}
            />
            {errors.name ? <p className="text-xs text-destructive">{errors.name}</p> : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="signup-company" className="text-xs font-semibold text-foreground">
              Company name
            </label>
            <input
              id="signup-company"
              autoComplete="organization"
              value={company}
              onChange={(e) => {
                setCompany(e.target.value)
                if (errors.company) setErrors((p) => ({ ...p, company: undefined }))
              }}
              placeholder="Okafor & Lane"
              aria-invalid={Boolean(errors.company)}
              className={inputClass}
            />
            {errors.company ? <p className="text-xs text-destructive">{errors.company}</p> : null}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="signup-email" className="text-xs font-semibold text-foreground">
            Work email
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (errors.email) setErrors((p) => ({ ...p, email: undefined }))
            }}
            placeholder="name@company.com"
            aria-invalid={Boolean(errors.email)}
            className={inputClass}
          />
          {errors.email ? <p className="text-xs text-destructive">{errors.email}</p> : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="signup-password" className="text-xs font-semibold text-foreground">
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (errors.password) setErrors((p) => ({ ...p, password: undefined }))
                }}
                placeholder="Minimum 8 characters"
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

          <div className="flex flex-col gap-1.5">
            <label htmlFor="signup-confirm" className="text-xs font-semibold text-foreground">
              Confirm password
            </label>
            <div className="relative">
              <input
                id="signup-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  if (errors.confirmPassword) setErrors((p) => ({ ...p, confirmPassword: undefined }))
                }}
                placeholder="Re-enter password"
                aria-invalid={Boolean(errors.confirmPassword)}
                className={cn(inputClass, 'pr-11')}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((s) => !s)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {showConfirm ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
            </div>
            {errors.confirmPassword ? <p className="text-xs text-destructive">{errors.confirmPassword}</p> : null}
          </div>
        </div>

        {password ? (
          <div className="flex items-center gap-2">
            <div className="grid flex-1 grid-cols-4 gap-1">
              {[1, 2, 3, 4].map((lvl) => (
                <span
                  key={lvl}
                  className={cn(
                    'h-1.5 rounded-full transition-colors',
                    score >= lvl ? (score <= 1 ? 'bg-destructive' : score === 2 ? 'bg-gold' : 'bg-primary') : 'bg-muted',
                  )}
                />
              ))}
            </div>
            <span className="font-mono text-[11px] font-medium text-muted-foreground">{strengthLabel}</span>
          </div>
        ) : null}

        <div className="flex flex-col gap-1">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted-foreground">
            <Checkbox
              checked={agreed}
              onCheckedChange={(c) => {
                setAgreed(Boolean(c))
                if (errors.agreed) setErrors((p) => ({ ...p, agreed: undefined }))
              }}
              className="mt-0.5"
            />
            <span>I agree to the BizOS 360 Workspace Terms and Privacy Policy.</span>
          </label>
          {errors.agreed ? <p className="text-xs text-destructive">{errors.agreed}</p> : null}
        </div>

        <button
          type="submit"
          disabled={loading || Boolean(successMsg)}
          className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-70"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Creating workspace…
            </>
          ) : (
            <>
              Create Workspace
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex flex-col gap-3 border-t border-border pt-5 text-center text-xs text-muted-foreground">
        <p>
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
        <p>
          <Link href="/pricing" className="hover:text-foreground">
            Compare Free, Starter, Professional &amp; Business plans →
          </Link>
        </p>
      </div>
    </div>
  )
}
