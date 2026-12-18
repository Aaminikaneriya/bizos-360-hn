'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { seedProjects, type Project } from '@/lib/projects-data'

const STORAGE_KEY = 'bizos_projects_v1'

let projects: Project[] = seedProjects
let hydrated = false
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => projects
const getServerSnapshot = () => seedProjects

function hydrateOnce() {
  if (hydrated || typeof window === 'undefined') return
  hydrated = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      projects = JSON.parse(raw) as Project[]
      listeners.forEach((l) => l())
    }
  } catch {
    // Ignore storage errors
  }
}

export function addProject(project: Project) {
  projects = [project, ...projects]
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
    } catch {
      // Ignore storage errors
    }
  }
  listeners.forEach((l) => l())
}

export function useProjects() {
  useEffect(() => {
    hydrateOnce()
  }, [])
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

export function useProject(id: string) {
  return useProjects().find((p) => p.id === id)
}
