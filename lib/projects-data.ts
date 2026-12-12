import { daysBetween, parseISODate, type TaskPriority } from '@/lib/tasks-data'

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed'
export type ProjectView = 'grid' | 'list'

export type Client = {
  id: string
  name: string
  initials: string
  industry: string
  contact: string
  contactRole: string
  email: string
  phone: string
  location: string
  since: string
}

export type MilestoneState = 'done' | 'current' | 'upcoming'
export type Milestone = { id: string; title: string; date: string; state: MilestoneState }

export type ProjectActivity = { id: string; memberId: string; action: string; target?: string; time: string }

export type BudgetLine = { label: string; amount: number }

export type Project = {
  id: string
  code: string
  name: string
  clientId: string
  description: string
  managerId: string
  teamIds: string[]
  startDate: string
  deadline: string
  budget: number
  spent: number
  priority: TaskPriority
  status: ProjectStatus
  progress: number
  milestones: Milestone[]
  activity: ProjectActivity[]
  budgetLines: BudgetLine[]
}

export const projectStatusOrder: ProjectStatus[] = ['planning', 'active', 'on_hold', 'completed']

export const projectStatusLabels: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On hold',
  completed: 'Completed',
}

export const clients: Client[] = [
  {
    id: 'atlas-freight',
    name: 'Atlas Freight',
    initials: 'AF',
    industry: 'Logistics',
    contact: 'Marcus Hale',
    contactRole: 'VP Marketing',
    email: 'marcus.hale@atlasfreight.com',
    phone: '+1 (312) 555-0148',
    location: 'Chicago, IL',
    since: '2023-03-14',
  },
  {
    id: 'brightwater-health',
    name: 'Brightwater Health',
    initials: 'BH',
    industry: 'Healthcare',
    contact: 'Dr. Ines Calder',
    contactRole: 'Chief Digital Officer',
    email: 'i.calder@brightwaterhealth.org',
    phone: '+1 (617) 555-0192',
    location: 'Boston, MA',
    since: '2022-09-02',
  },
  {
    id: 'halden-logistics',
    name: 'Halden Logistics',
    initials: 'HL',
    industry: 'Supply chain',
    contact: 'Sven Halden',
    contactRole: 'Head of Operations',
    email: 'sven@haldenlogistics.eu',
    phone: '+46 8 555 019 33',
    location: 'Stockholm, SE',
    since: '2024-01-22',
  },
  {
    id: 'merrow-labs',
    name: 'Merrow Labs',
    initials: 'ML',
    industry: 'Retail tech',
    contact: 'Ava Lindqvist',
    contactRole: 'Director of Data',
    email: 'ava@merrowlabs.io',
    phone: '+1 (415) 555-0177',
    location: 'San Francisco, CA',
    since: '2023-11-08',
  },
  {
    id: 'solenne-hotels',
    name: 'Solenne Hotels',
    initials: 'SH',
    industry: 'Hospitality',
    contact: 'Camille Roux',
    contactRole: 'Group Digital Lead',
    email: 'camille.roux@solennehotels.com',
    phone: '+33 1 55 50 21 87',
    location: 'Paris, FR',
    since: '2026-11-30',
  },
]

export function getClient(id: string) {
  return clients.find((c) => c.id === id) ?? clients[0]
}

export const seedProjects: Project[] = [
  {
    id: 'atlas-rebrand',
    code: 'PRJ-104',
    name: 'Atlas Rebrand',
    clientId: 'atlas-freight',
    description:
      'A full visual identity refresh for Atlas Freight — new logo system, fleet livery, packaging and wayfinding — rolled out across 40 depots in North America.',
    managerId: 'jm',
    teamIds: ['jm', 'rk', 'ls', 'pk'],
    startDate: '2026-09-07',
    deadline: '2026-12-22',
    budget: 86000,
    spent: 61200,
    priority: 'high',
    status: 'active',
    progress: 58,
    milestones: [
      { id: 'm1', title: 'Discovery & brand audit', date: '2026-09-25', state: 'done' },
      { id: 'm2', title: 'Identity concepts approved', date: '2026-10-23', state: 'done' },
      { id: 'm3', title: 'Packaging & livery system', date: '2026-12-08', state: 'current' },
      { id: 'm4', title: 'Brand guidelines handoff', date: '2026-12-22', state: 'upcoming' },
    ],
    activity: [
      { id: 'a1', memberId: 'jm', action: 'flagged milestone', target: 'Packaging & livery system', time: '2h ago' },
      { id: 'a2', memberId: 'rk', action: 'uploaded', target: 'Livery mockups v3', time: 'Yesterday' },
      { id: 'a3', memberId: 'pk', action: 'requested client approval on', target: 'Milestone 3', time: 'Dec 9' },
      { id: 'a4', memberId: 'ls', action: 'shared research report', target: 'Depot signage audit', time: 'Dec 4' },
      { id: 'a5', memberId: 'jm', action: 'completed milestone', target: 'Identity concepts approved', time: 'Oct 23' },
    ],
    budgetLines: [
      { label: 'Design', amount: 34800 },
      { label: 'Strategy', amount: 14200 },
      { label: 'Production', amount: 9600 },
      { label: 'Tools & licences', amount: 2600 },
    ],
  },
  {
    id: 'patient-portal-2',
    code: 'PRJ-098',
    name: 'Patient Portal 2.0',
    clientId: 'brightwater-health',
    description:
      'Rebuild of the Brightwater patient portal with appointment booking, secure messaging, prescription refills and WCAG 2.2 AA compliance across web and mobile.',
    managerId: 'tn',
    teamIds: ['tn', 'ao', 'dv', 'mb'],
    startDate: '2026-07-13',
    deadline: '2027-01-08',
    budget: 142000,
    spent: 108400,
    priority: 'urgent',
    status: 'active',
    progress: 82,
    milestones: [
      { id: 'm1', title: 'Clinical workflow mapping', date: '2026-08-07', state: 'done' },
      { id: 'm2', title: 'Booking & messaging beta', date: '2026-10-16', state: 'done' },
      { id: 'm3', title: 'Accessibility audit', date: '2026-12-15', state: 'current' },
      { id: 'm4', title: 'UAT sign-off & launch', date: '2027-01-08', state: 'upcoming' },
    ],
    activity: [
      { id: 'a1', memberId: 'dv', action: 'pushed fix for', target: 'Reminder timezone bug', time: '40m ago' },
      { id: 'a2', memberId: 'mb', action: 'opened review on', target: 'Accessibility audit', time: '3h ago' },
      { id: 'a3', memberId: 'tn', action: 'scheduled', target: 'UAT sign-off session', time: 'Yesterday' },
      { id: 'a4', memberId: 'ao', action: 'approved change request', target: 'Refill reminders', time: 'Dec 7' },
    ],
    budgetLines: [
      { label: 'Engineering', amount: 71200 },
      { label: 'Design', amount: 18300 },
      { label: 'QA', amount: 12900 },
      { label: 'Infrastructure', amount: 6000 },
    ],
  },
  {
    id: 'erp-data-migration',
    code: 'PRJ-107',
    name: 'ERP Data Migration',
    clientId: 'halden-logistics',
    description:
      'Migration of 14 years of inventory, order and supplier records from Halden’s legacy AS/400 system into the new cloud ERP with zero-downtime cutover.',
    managerId: 'pk',
    teamIds: ['pk', 'ls', 'dv'],
    startDate: '2026-10-19',
    deadline: '2027-02-14',
    budget: 118000,
    spent: 39800,
    priority: 'high',
    status: 'active',
    progress: 41,
    milestones: [
      { id: 'm1', title: 'Legacy schema mapping', date: '2026-11-20', state: 'done' },
      { id: 'm2', title: 'Validation scripts', date: '2026-12-18', state: 'current' },
      { id: 'm3', title: 'Migration dry run', date: '2027-01-15', state: 'upcoming' },
      { id: 'm4', title: 'Production cutover', date: '2027-02-14', state: 'upcoming' },
    ],
    activity: [
      { id: 'a1', memberId: 'ls', action: 'submitted for review', target: 'Data validation scripts', time: '1h ago' },
      { id: 'a2', memberId: 'dv', action: 'mapped', target: '212 of 340 legacy tables', time: 'Dec 10' },
      { id: 'a3', memberId: 'pk', action: 'shared status report with', target: 'Halden Logistics', time: 'Dec 5' },
    ],
    budgetLines: [
      { label: 'Engineering', amount: 26400 },
      { label: 'Data analysis', amount: 9800 },
      { label: 'Infrastructure', amount: 3600 },
    ],
  },
  {
    id: 'retail-analytics-suite',
    code: 'PRJ-091',
    name: 'Retail Analytics Suite',
    clientId: 'merrow-labs',
    description:
      'Store-level performance dashboards for Merrow Labs’ retail partners — footfall, basket size, conversion and inventory health in a single real-time view.',
    managerId: 'ls',
    teamIds: ['ls', 'tn', 'jm'],
    startDate: '2026-08-03',
    deadline: '2026-12-18',
    budget: 64000,
    spent: 57900,
    priority: 'medium',
    status: 'active',
    progress: 94,
    milestones: [
      { id: 'm1', title: 'KPI definitions', date: '2026-09-04', state: 'done' },
      { id: 'm2', title: 'Data pipeline live', date: '2026-10-09', state: 'done' },
      { id: 'm3', title: 'Dashboard performance pass', date: '2026-12-11', state: 'done' },
      { id: 'm4', title: 'Final handoff', date: '2026-12-18', state: 'current' },
    ],
    activity: [
      { id: 'a1', memberId: 'jm', action: 'started packaging', target: 'Final dashboard handoff', time: '5h ago' },
      { id: 'a2', memberId: 'tn', action: 'completed', target: 'Dashboard performance pass', time: 'Yesterday' },
      { id: 'a3', memberId: 'ls', action: 'closed milestone', target: 'Data pipeline live', time: 'Oct 9' },
    ],
    budgetLines: [
      { label: 'Data engineering', amount: 31400 },
      { label: 'Design', amount: 15200 },
      { label: 'Product', amount: 11300 },
    ],
  },
  {
    id: 'solenne-booking-engine',
    code: 'PRJ-112',
    name: 'Solenne Booking Engine',
    clientId: 'solenne-hotels',
    description:
      'Direct-booking engine for Solenne’s 18 boutique properties with dynamic rates, loyalty integration and a refreshed mobile checkout to cut OTA commissions.',
    managerId: 'ao',
    teamIds: ['ao', 'tn', 'jm', 'dv'],
    startDate: '2027-01-11',
    deadline: '2027-05-28',
    budget: 168000,
    spent: 4200,
    priority: 'high',
    status: 'planning',
    progress: 6,
    milestones: [
      { id: 'm1', title: 'Kickoff & discovery', date: '2027-01-22', state: 'current' },
      { id: 'm2', title: 'Rate engine prototype', date: '2027-03-05', state: 'upcoming' },
      { id: 'm3', title: 'Loyalty integration', date: '2027-04-16', state: 'upcoming' },
      { id: 'm4', title: 'Launch on all properties', date: '2027-05-28', state: 'upcoming' },
    ],
    activity: [
      { id: 'a1', memberId: 'ao', action: 'signed statement of work with', target: 'Solenne Hotels', time: 'Dec 8' },
      { id: 'a2', memberId: 'tn', action: 'drafted', target: 'Discovery workshop agenda', time: 'Dec 10' },
    ],
    budgetLines: [{ label: 'Pre-sales & scoping', amount: 4200 }],
  },
  {
    id: 'halden-fleet-app',
    code: 'PRJ-101',
    name: 'Fleet Tracking App',
    clientId: 'halden-logistics',
    description:
      'Driver-facing mobile app for route updates, proof-of-delivery capture and vehicle checks. Paused while Halden finalises their telematics vendor.',
    managerId: 'tn',
    teamIds: ['tn', 'dv', 'mb'],
    startDate: '2026-08-24',
    deadline: '2027-01-29',
    budget: 72000,
    spent: 23800,
    priority: 'medium',
    status: 'on_hold',
    progress: 33,
    milestones: [
      { id: 'm1', title: 'Driver research', date: '2026-09-18', state: 'done' },
      { id: 'm2', title: 'Clickable prototype', date: '2026-10-30', state: 'done' },
      { id: 'm3', title: 'Telematics integration', date: '2026-12-18', state: 'current' },
      { id: 'm4', title: 'Pilot with 20 drivers', date: '2027-01-29', state: 'upcoming' },
    ],
    activity: [
      { id: 'a1', memberId: 'tn', action: 'placed project on hold pending', target: 'Vendor decision', time: 'Nov 28' },
      { id: 'a2', memberId: 'dv', action: 'archived branch', target: 'telematics-spike', time: 'Nov 27' },
      { id: 'a3', memberId: 'mb', action: 'logged usability findings for', target: 'Clickable prototype', time: 'Nov 3' },
    ],
    budgetLines: [
      { label: 'Design', amount: 11600 },
      { label: 'Engineering', amount: 9400 },
      { label: 'Research', amount: 2800 },
    ],
  },
  {
    id: 'brightwater-intranet',
    code: 'PRJ-086',
    name: 'Clinician Intranet',
    clientId: 'brightwater-health',
    description:
      'Internal knowledge hub for 2,300 Brightwater clinicians with rota lookups, policy search and shift handover notes — launched ahead of schedule.',
    managerId: 'ao',
    teamIds: ['ao', 'dv', 'rk'],
    startDate: '2026-04-06',
    deadline: '2026-08-28',
    budget: 54000,
    spent: 51300,
    priority: 'low',
    status: 'completed',
    progress: 100,
    milestones: [
      { id: 'm1', title: 'Content audit', date: '2026-04-30', state: 'done' },
      { id: 'm2', title: 'Search & rota modules', date: '2026-06-26', state: 'done' },
      { id: 'm3', title: 'Staff rollout', date: '2026-08-21', state: 'done' },
    ],
    activity: [
      { id: 'a1', memberId: 'ao', action: 'closed project', target: 'Clinician Intranet', time: 'Aug 21' },
      { id: 'a2', memberId: 'rk', action: 'published', target: 'Launch announcement', time: 'Aug 20' },
    ],
    budgetLines: [
      { label: 'Engineering', amount: 32100 },
      { label: 'Content strategy', amount: 12800 },
      { label: 'Design', amount: 6400 },
    ],
  },
  {
    id: 'merrow-forecasting',
    code: 'PRJ-109',
    name: 'Demand Forecasting Pilot',
    clientId: 'merrow-labs',
    description:
      'Machine-learning pilot predicting weekly SKU demand for five partner stores, feeding directly into the Retail Analytics Suite replenishment view.',
    managerId: 'ls',
    teamIds: ['ls', 'dv'],
    startDate: '2026-11-16',
    deadline: '2027-03-12',
    budget: 48000,
    spent: 9100,
    priority: 'medium',
    status: 'active',
    progress: 22,
    milestones: [
      { id: 'm1', title: 'Historical data extract', date: '2026-12-04', state: 'done' },
      { id: 'm2', title: 'Baseline model', date: '2027-01-15', state: 'current' },
      { id: 'm3', title: 'Store pilot readout', date: '2027-03-12', state: 'upcoming' },
    ],
    activity: [
      { id: 'a1', memberId: 'ls', action: 'shared notebook', target: 'Seasonality exploration', time: 'Dec 11' },
      { id: 'a2', memberId: 'dv', action: 'provisioned', target: 'Feature store', time: 'Dec 2' },
    ],
    budgetLines: [
      { label: 'Data science', amount: 7300 },
      { label: 'Compute', amount: 1800 },
    ],
  },
  {
    id: 'atlas-customer-portal',
    code: 'PRJ-079',
    name: 'Shipper Self-Service Portal',
    clientId: 'atlas-freight',
    description:
      'Self-service portal letting Atlas shippers book loads, track consignments and download invoices — cut inbound support calls by 38%.',
    managerId: 'pk',
    teamIds: ['pk', 'dv', 'mb', 'jm'],
    startDate: '2026-02-02',
    deadline: '2026-07-17',
    budget: 96000,
    spent: 98400,
    priority: 'high',
    status: 'completed',
    progress: 100,
    milestones: [
      { id: 'm1', title: 'Booking flow MVP', date: '2026-03-27', state: 'done' },
      { id: 'm2', title: 'Tracking & invoices', date: '2026-05-29', state: 'done' },
      { id: 'm3', title: 'General availability', date: '2026-07-17', state: 'done' },
    ],
    activity: [
      { id: 'a1', memberId: 'pk', action: 'sent final report to', target: 'Atlas Freight', time: 'Jul 24' },
      { id: 'a2', memberId: 'mb', action: 'signed off', target: 'Release 1.0 QA', time: 'Jul 15' },
    ],
    budgetLines: [
      { label: 'Engineering', amount: 58200 },
      { label: 'Design', amount: 21400 },
      { label: 'QA', amount: 13800 },
      { label: 'Infrastructure', amount: 5000 },
    ],
  },
]

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const compactCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function formatCurrency(value: number) {
  return currency.format(value)
}

export function formatCompactCurrency(value: number) {
  return compactCurrency.format(value)
}

export function formatDate(iso: string, withYear = true) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  }).format(parseISODate(iso))
}

export function daysLeft(project: Project, todayIso: string) {
  return daysBetween(todayIso, project.deadline)
}

export function isProjectOverdue(project: Project, todayIso: string) {
  return project.status !== 'completed' && project.deadline < todayIso
}

export function timeElapsedPercent(project: Project, todayIso: string) {
  const total = Math.max(1, daysBetween(project.startDate, project.deadline))
  const elapsed = daysBetween(project.startDate, todayIso)
  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)))
}
