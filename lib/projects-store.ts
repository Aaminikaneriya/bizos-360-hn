'use client'

import { useSyncExternalStore } from 'react'
import { seedProjects, type Project } from '@/lib/projects-data'

// In-memory store so projects created on /projects stay available on /projects/[id]
// during client-side navigation. Resets on full reload (frontend-only mock data).
let projects: Project[] = seedProjects
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = () => projects
const getServerSnapshot = () => seedProjects

export function addProject(project: Project) {
  projects = [project, ...projects]
  listeners.forEach((l) => l())
}

export function useProjects() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

export function useProject(id: string) {
  return useProjects().find((p) => p.id === id)
}
