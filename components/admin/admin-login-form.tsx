'use client'

import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { LogoMark } from '@/components/dashboard/logo'
import { apiFetch, ApiClientError } from '@/lib/client/api'

export function AdminLoginForm() {
  const router = useRouter()
  const [adminEmail, setAdminEmail] = useState('owner@bizos360.com')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    apiFetch<{ authenticated: boolean }>('/api/admin/auth/me')
      .then((res) => {
        if (active && res.authenticated) {
          router.replace('/admin/dashboard')
        }
      })
      .catch(() => null)
    return () => {
      active = false
    }
  }, [router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!adminEmail.trim() || !adminEmail.includes('@')) {
      setError('Enter a valid administrator email.')
      return
    }
    if (!password) {
      setError('Enter your administrator access password.')
      return
    }
    setError('')
    setSubmitting(true)
    try {
      await apiFetch('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: adminEmail.trim().toLowerCase(),
          password,
        }),
      })
      router.push('/admin/dashboard')
      router.refresh()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,#eaf4ee_0%,transparent_55%)]"
      />

      <div className="reveal relative z-10 w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div className="flex items-center gap-3">
            <LogoMark className="size-10" />
            <div className="text-left leading-tight">
              <p className="text-lg font-bold tracking-tight text-foreground">
                BizOS <span className="text-gold">360</span>
              </p>
              <p className="font-mono text-[11px] font-semibold tracking-wider text-primary uppercase">
                Super Admin Console
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-(--shadow-lift) sm:p-8">
          <div className="mb-5 flex flex-col gap-1">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Administrator Sign In</h1>
            <p className="text-sm text-muted-foreground">
              Private platform governance portal for the BizOS 360 owner.
            </p>
          </div>

          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-primary/25 bg-secondary/70 px-3.5 py-3 text-xs leading-relaxed text-primary">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
              Protected by server-side credential verification and HttpOnly session cookies. Normal workspace accounts cannot access this portal.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
              >
                {error}
              </p>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-email" className="text-xs font-semibold text-foreground">
                Owner Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                value={adminEmail}
                onChange={(e) => {
                  setAdminEmail(e.target.value)
                  if (error) setError('')
                }}
                placeholder="owner@bizos360.com"
                className="h-10.5 w-full rounded-lg border border-border bg-background px-3.5 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-password" className="text-xs font-semibold text-foreground">
                Admin Access Key
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError('')
                  }}
                  placeholder="Enter administrator password…"
                  className="h-10.5 w-full rounded-lg border border-border bg-background pr-10 pl-10 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:bg-primary/90 disabled:opacity-60"
            >
              <span>{submitting ? 'Signing In…' : 'Open Super Admin Panel'}</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <div className="mt-5 flex items-center justify-between px-1 text-xs text-muted-foreground">
          <span>Restricted operational interface</span>
          <Link href="/" className="font-medium text-primary hover:underline">
            Return to BizOS 360
          </Link>
        </div>
      </div>
    </div>
  )
}
