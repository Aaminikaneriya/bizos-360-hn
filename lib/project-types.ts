import { daysBetween, type TaskPriority, type TaskStatus } from '@/lib/tasks-data'

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed'
export type ProjectView = 'grid' | 'list'
export type MilestoneState = 'done' | 'current' | 'upcoming'

export type Milestone = {
  id: string
  title: string
  date: string
  state: MilestoneState
}

export type BudgetLine = {
  label: string
  amount: number
}

export type TeamMemberSummary = {
  id: string
  name: string
  initials: string
  role: string
}

export type ApiProject = {
  id: string
  slug: string
  code: string
  name: string
  clientId: string
  clientName: string
  clientInitials: string
  description: string
  managerId: string
  managerName: string
  managerInitials: string
  teamIds: string[]
  teamMembers: TeamMemberSummary[]
  startDate: string
  deadline: string
  budget: number
  spent: number
  priority: TaskPriority
  status: ProjectStatus
  progress: number
  milestones: Milestone[]
  budgetLines: BudgetLine[]
}

export type ProjectClientSummary = {
  id: string
  name: string
  contact: string
  email: string
  phone: string
  address: string
  industry: string
  since: string
}

export type LinkedTaskSummary = {
  id: string
  key: string
  title: string
  status: TaskStatus
  priority: TaskPriority
  dueDate: string
  assigneeId: string
  assigneeName: string
  assigneeInitials: string
}

export type ProjectActivityItem = {
  id: string
  actorName: string
  actorInitials: string
  action: string
  target: string
  createdAt: string
}

export type ProjectDetailPayload = {
  project: ApiProject
  client: ProjectClientSummary | null
  team: TeamMemberSummary[]
  linkedTasks: LinkedTaskSummary[]
  activity: ProjectActivityItem[]
}

export type ProjectClientOption = {
  id: string
  company: string
  name: string
}

export type ProjectMemberOption = {
  id: string
  name: string
  initials: string
  role?: string
}

export const projectStatusOrder: ProjectStatus[] = ['planning', 'active', 'on_hold', 'completed']

export const projectStatusLabels: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On hold',
  completed: 'Completed',
}

export const projectSortOptions = [
  { value: 'newest', label: 'Newest first' },
  { value: 'deadline', label: 'Earliest deadline' },
  { value: 'progress', label: 'Highest progress' },
  { value: 'budget', label: 'Highest budget' },
  { value: 'name', label: 'Name (A–Z)' },
] as const
export type ProjectSortOption = (typeof projectSortOptions)[number]['value']

const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const shortDateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const currencyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const compactCurrencyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function formatProjectDate(iso: string, includeYear = true) {
  if (!iso) return '—'
  const dateOnly = iso.slice(0, 10)
  const parsed = new Date(`${dateOnly}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return iso
  return (includeYear ? dateFmt : shortDateFmt).format(parsed)
}

export function formatProjectCurrency(amount: number) {
  return currencyFmt.format(amount || 0)
}

export function formatCompactProjectCurrency(amount: number) {
  return compactCurrencyFmt.format(amount || 0)
}

export function projectDaysLeft(project: ApiProject, todayIso: string) {
  if (!project.deadline) return 0
  return daysBetween(todayIso, project.deadline)
}

export function isProjectOverdue(project: ApiProject, todayIso: string) {
  if (project.status === 'completed' || !project.deadline) return false
  return project.deadline < todayIso
}

export function timeElapsedPercent(project: ApiProject, todayIso: string) {
  if (!project.startDate || !project.deadline) return 0
  const total = daysBetween(project.startDate, project.deadline)
  if (total <= 0) return 100
  const elapsed = daysBetween(project.startDate, todayIso)
  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)))
}
