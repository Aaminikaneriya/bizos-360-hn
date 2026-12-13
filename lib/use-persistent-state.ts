'use client'

import { useEffect, useState } from 'react'

/**
 * Hydration-safe localStorage-backed state hook.
 * Renders `initialValue` on SSR and initial hydration, then syncs from localStorage.
 */
export function usePersistentState<T>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(initialValue)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key)
      if (raw !== null) {
        setState(JSON.parse(raw) as T)
      }
    } catch {
      // Ignore storage/parse errors and keep fallback seed state
    } finally {
      setHydrated(true)
    }
  }, [key])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(key, JSON.stringify(state))
    } catch {
      // Ignore quota errors in private browsing
    }
  }, [key, state, hydrated])

  return [state, setState]
}
