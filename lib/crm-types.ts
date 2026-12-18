export const leadStatuses = ['New', 'Contacted', 'Interested', 'Converted', 'Active', 'Lost'] as const
export type ClientStatus = (typeof leadStatuses)[number]

export const clientTypes = ['Enterprise', 'SMB', 'Startup', 'Agency', 'Individual'] as const
export type ClientType = (typeof clientTypes)[number]

export const sortOptions = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'annualValue', label: 'Highest value' },
  { value: 'lastContact', label: 'Recent contact' },
  { value: 'followUpDue', label: 'Follow-up due' },
] as const
export type SortOption = (typeof sortOptions)[number]['value']

export const leadPipelineStatuses = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'] as const
export type LeadPipelineStatus = (typeof leadPipelineStatuses)[number]

export const dealStages = ['Discovery', 'Proposal', 'Negotiation', 'Won', 'Lost'] as const
export type DealStage = (typeof dealStages)[number]

export type CrmFollowUp = {
  id: string
  date: string
  channel: 'Call' | 'Email' | 'Meeting'
  outcome: string
  done: boolean
}

export type CrmInternalNote = {
  id: string
  author: string
  date: string
  body: string
}

export type CrmClient = {
  id: string
  code: string
  name: string
  company: string
  email: string
  phone: string
  address: string
  type: ClientType
  status: ClientStatus
  managerId: string
  managerName: string
  managerInitials: string
  industry: string
  website: string
  employees: string
  annualValue: number
  lastContact: string
  createdAt: string
  followUpDue?: string
  notes: string
  followUps: CrmFollowUp[]
  internalNotes: CrmInternalNote[]
}

export type CrmClientProject = {
  id: string
  code: string
  slug: string
  name: string
  status: string
  progress: number
  deadline: string
  budget: number
  spent: number
}

export type CrmClientDealSummary = {
  id: string
  title: string
  stage: DealStage
  value: number
  currency: string
  probability: number
  expectedCloseDate: string
}

export type CrmClientActivity = {
  id: string
  actorName: string
  actorInitials: string
  action: string
  target: string
  createdAt: string
}

export type CrmClientDetailPayload = {
  client: CrmClient
  projects: CrmClientProject[]
  deals: CrmClientDealSummary[]
  activity: CrmClientActivity[]
}

export type CrmLead = {
  id: string
  name: string
  company: string
  email: string
  phone: string
  source: string
  status: LeadPipelineStatus
  estimatedValue: number
  ownerId: string
  ownerName: string
  followUpDue: string
  notes: string
  convertedClientId: string
  createdAt: string
}

export type CrmDeal = {
  id: string
  title: string
  company: string
  clientId: string
  leadId: string
  stage: DealStage
  value: number
  currency: 'USD' | 'EUR' | 'GBP'
  probability: number
  expectedCloseDate: string
  ownerId: string
  ownerName: string
  notes: string
  createdAt: string
}

export type CrmMemberOption = {
  id: string
  name: string
  initials: string
  role?: string
}

export function getTodayIso() {
  return new Date().toISOString().slice(0, 10)
}

const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const shortDateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

export function formatDate(iso: string, short = false) {
  if (!iso) return '—'
  const dateOnly = iso.slice(0, 10)
  const parsed = new Date(`${dateOnly}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return iso
  return (short ? shortDateFormatter : dateFormatter).format(parsed)
}

export function daysBetween(fromIso: string, toIso = getTodayIso()) {
  if (!fromIso) return 0
  const fromMs = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`)
  const toMs = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return 0
  return Math.round((toMs - fromMs) / 86_400_000)
}

export function relativeDay(iso: string) {
  if (!iso) return '—'
  const diff = daysBetween(iso, getTodayIso())
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff > 1 && diff < 7) return `${diff} days ago`
  return formatDate(iso, true)
}

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'CL'
  )
}

export function formatCurrency(value: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value || 0)
}
