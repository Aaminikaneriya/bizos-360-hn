'use client'

import { ArrowRight, CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { LogoMark } from '@/components/dashboard/logo'
import { cn } from '@/lib/utils'

const bootSteps = [
  'Initializing global workspace',
  'Syncing CRM, projects & billing ledgers',
  'Preparing your executive suite',
]

export function SplashScreen() {
  const router = useRouter()
  const [progress, setProgress] = useState(12)
  const [paused, setPaused] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (paused || ready) return
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setReady(true)
          return 100
        }
        return Math.min(100, prev + 4)
      })
    }, 95)
    return () => window.clearInterval(timer)
  }, [paused, ready])

  useEffect(() => {
    if (!ready || paused) return
    const navTimer = window.setTimeout(() => {
      router.push('/login')
    }, 650)
    return () => window.clearTimeout(navTimer)
  }, [ready, paused, router])

  const stepIndex = progress < 40 ? 0 : progress < 80 ? 1 : 2

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-between overflow-hidden bg-background px-6 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/10 bg-secondary/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold/20"
      />

      <header className="relative z-10 flex w-full max-w-5xl items-center justify-between text-xs text-muted-foreground">
        <span className="font-mono tracking-[0.14em] uppercase">BizOS 360 · Edition 2.4</span>
        <div className="flex items-center gap-3">
          <Link href="/pricing" className="font-medium hover:text-foreground">
            Pricing
          </Link>
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Skip intro →
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <div className="reveal relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute size-28 animate-ping rounded-3xl bg-primary/10 [animation-duration:2.4s]"
          />
          <span
            aria-hidden="true"
            className="absolute size-24 rounded-3xl border border-gold/40 bg-gold-soft/40 transition-transform duration-700"
          />
          <LogoMark className="relative size-20 rounded-2xl shadow-(--shadow-lift) [&_svg]:size-10" />
        </div>

        <div className="reveal mt-8 flex flex-col items-center gap-3" style={{ animationDelay: '120ms' }}>
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            BizOS <span className="text-gold">360</span>
          </h1>
          <p className="max-w-sm text-base leading-relaxed text-muted-foreground">
            Your complete business operating system for clients, delivery, finance and global teams.
          </p>
        </div>

        <div
          className="reveal mt-10 flex w-full flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)"
          style={{ animationDelay: '220ms' }}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-foreground">
              {ready ? (
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <span className="size-2 animate-pulse rounded-full bg-gold" aria-hidden="true" />
              )}
              {ready ? 'Workspace ready' : bootSteps[stepIndex]}
            </span>
            <span className="font-mono font-semibold text-primary tabular-nums">{progress}%</span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workspace initialization progress"
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-150 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReady(false)
                  setPaused(false)
                  setProgress(8)
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Replay
              </button>
            </div>

            <Link
              href="/login"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:bg-primary/90',
              )}
            >
              Continue to Sign in
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </main>

      <footer className="relative z-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Public Home
        </Link>
        <Link href="/login" className="hover:text-foreground">
          Sign in
        </Link>
        <Link href="/signup" className="hover:text-foreground">
          Create workspace
        </Link>
        <Link href="/pricing" className="hover:text-foreground">
          Plans &amp; Pricing
        </Link>
        <Link href="/overview" className="hover:text-foreground">
          Overview Dashboard
        </Link>
      </footer>
    </div>
  )
}
