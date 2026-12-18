'use client'

import { useSyncExternalStore } from 'react'
import type { BillingCycle, PlanId } from './plans-data'

export type DemoSession = {
  signedIn: boolean
  fullName: string
  firstName: string
  email: string
  role: string
  initials: string
  workspace: string
  verified: boolean
  rememberMe: boolean
  planId: PlanId
  billingCycle: BillingCycle
}

const STORAGE_KEY = 'bizos_demo_session_v1'

export const defaultSession: DemoSession = {
  signedIn: true,
  fullName: 'Amara Okafor',
  firstName: 'Amara',
  email: 'amara@okaforlane.com',
  role: 'Managing Director',
  initials: 'AO',
  workspace: 'Okafor & Lane Consulting',
  verified: true,
  rememberMe: true,
  planId: 'business',
  billingCycle: 'yearly',
}

let cachedSession: DemoSession = defaultSession
let loaded = false
const listeners = new Set<() => void>()

function readFromStorage(): DemoSession {
  if (typeof window === 'undefined') return defaultSession
  if (!loaded) {
    loaded = true
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) cachedSession = { ...defaultSession, ...(JSON.parse(raw) as Partial<DemoSession>) }
    } catch {
      cachedSession = defaultSession
    }
  }
  return cachedSession
}

function writeSession(next: DemoSession) {
  cachedSession = next
  loaded = true
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage quota issues
    }
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'AO'
  )
}

export function updateDemoSession(patch: Partial<DemoSession>) {
  const current = readFromStorage()
  const fullName = patch.fullName ?? current.fullName
  const firstName = patch.firstName ?? (fullName.trim().split(/\s+/)[0] || current.firstName)
  const initials = patch.initials ?? getInitials(fullName)
  writeSession({
    ...current,
    ...patch,
    fullName,
    firstName,
    initials,
  })
}

export function signOutDemoSession() {
  const current = readFromStorage()
  writeSession({
    ...current,
    signedIn: false,
  })
}

export function useDemoSession() {
  return useSyncExternalStore(
    subscribe,
    () => readFromStorage(),
    () => defaultSession,
  )
}
