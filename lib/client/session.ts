'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { apiFetch } from './api'
import type { BillingCycle, PlanId } from '@/lib/plans-data'

export type SessionUser = {
  id: string
  name: string
  email: string
  emailVerified: boolean
  initials: string
  phone?: string
  location?: string
  timezone?: string
  twoFactorEnabled?: boolean
}

export type SessionWorkspace = {
  id: string
  name: string
  slug: string
  legalName?: string
  taxId?: string
  billingEmail?: string
  address?: string
  logoUrl?: string
  defaultInviteRole?: 'Admin' | 'Manager' | 'Employee'
  industry?: string
  teamSize?: string
  onboardingCompleted?: boolean
  locale?: {
    currency: string
    language: string
    timezone: string
    dateFormat: string
    weekStart: string
  }
  appearance?: {
    density: 'comfortable' | 'compact'
    showBadges: boolean
    subtleMotion: boolean
  }
  notifications?: {
    overdueInvoices: boolean
    riskMilestones: boolean
    leaveApprovals: boolean
    clientRenewals: boolean
    weeklyDigest: boolean
  }
}

export type SessionMembership = {
  id: string
  role: 'Owner' | 'Admin' | 'Manager' | 'Employee'
  jobTitle: string
  department: string
  initials: string
}

export type SessionSubscription = {
  planId: PlanId
  billingCycle: BillingCycle
  status: string
  seatLimit: number
}

export type SessionState = {
  loading: boolean
  authenticated: boolean
  user: SessionUser | null
  workspace: SessionWorkspace | null
  membership: SessionMembership | null
  subscription: SessionSubscription | null
  workspaces: { id: string; name: string; slug: string }[]
}

const initialState: SessionState = {
  loading: true,
  authenticated: false,
  user: null,
  workspace: null,
  membership: null,
  subscription: null,
  workspaces: [],
}

let state: SessionState = initialState
let fetchPromise: Promise<void> | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export async function refreshSession(force = false) {
  if (fetchPromise && !force) return fetchPromise
  fetchPromise = (async () => {
    try {
      const data = await apiFetch<Omit<SessionState, 'loading'>>('/api/auth/me', { cache: 'no-store' })
      state = { loading: false, ...data }
    } catch {
      state = { ...initialState, loading: false }
    } finally {
      fetchPromise = null
      emit()
    }
  })()
  return fetchPromise
}

export async function logoutSession() {
  await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
  state = { ...initialState, loading: false }
  emit()
}

export function useSession() {
  useEffect(() => {
    if (state.loading && !fetchPromise) {
      void refreshSession()
    }
  }, [])
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initialState,
  )
}
