export const leadStatuses = ['New', 'Contacted', 'Interested', 'Converted', 'Active', 'Lost'] as const
export type LeadStatus = (typeof leadStatuses)[number]

export const clientTypes = ['Enterprise', 'SMB', 'Startup', 'Agency', 'Individual'] as const
export type ClientType = (typeof clientTypes)[number]

export const managers = [
  { id: 'ao', name: 'Amara Okafor', initials: 'AO' },
  { id: 'jm', name: 'Jonah Mercer', initials: 'JM' },
  { id: 'pk', name: 'Priya Kapoor', initials: 'PK' },
  { id: 'rk', name: 'Rafael King', initials: 'RK' },
  { id: 'tn', name: 'Thandiwe Nkosi', initials: 'TN' },
] as const
export type ManagerId = (typeof managers)[number]['id']

export function getManager(id: ManagerId) {
  return managers.find((m) => m.id === id) ?? managers[0]
}

export type Client = {
  id: string
  name: string
  company: string
  email: string
  phone: string
  address: string
  type: ClientType
  status: LeadStatus
  managerId: ManagerId
  industry: string
  website: string
  employees: string
  annualValue: number
  lastContact: string
  createdAt: string
  followUpDue?: string
  notes: string
}

export const sortOptions = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name (A–Z)' },
] as const
export type SortOption = (typeof sortOptions)[number]['value']

export const initialClients: Client[] = [
  {
    id: 'c-1042',
    name: 'Naledi Dube',
    company: 'Brightwater Health',
    email: 'naledi.dube@brightwater.health',
    phone: '+1 (415) 555-0142',
    address: '220 Mission St, San Francisco, CA',
    type: 'Enterprise',
    status: 'Active',
    managerId: 'ao',
    industry: 'Healthcare',
    website: 'brightwater.health',
    employees: '1,200',
    annualValue: 96000,
    lastContact: '2026-12-10',
    createdAt: '2025-03-14',
    followUpDue: '2026-12-18',
    notes: 'Annual retainer expires Dec 20. Prefers Thursday morning calls. Decision maker on renewal.',
  },
  {
    id: 'c-1041',
    name: 'Marcus Halden',
    company: 'Halden Logistics',
    email: 'm.halden@haldenlogistics.com',
    phone: '+1 (312) 555-0188',
    address: '900 W Fulton Market, Chicago, IL',
    type: 'Enterprise',
    status: 'Active',
    managerId: 'pk',
    industry: 'Logistics',
    website: 'haldenlogistics.com',
    employees: '3,400',
    annualValue: 148000,
    lastContact: '2026-12-08',
    createdAt: '2025-06-02',
    followUpDue: '2026-12-11',
    notes: 'Invoice INV-2409 is 17 days overdue. Finance contact is Dana Wu (AP).',
  },
  {
    id: 'c-1040',
    name: 'Elise Moreau',
    company: 'Solenne Hotels Group',
    email: 'elise@solennehotels.com',
    phone: '+33 1 55 50 21 40',
    address: '14 Rue de la Paix, Paris, FR',
    type: 'Enterprise',
    status: 'Converted',
    managerId: 'pk',
    industry: 'Hospitality',
    website: 'solennehotels.com',
    employees: '860',
    annualValue: 72000,
    lastContact: '2026-12-09',
    createdAt: '2026-12-09',
    followUpDue: '2026-12-12',
    notes: 'Signed SOW for guest analytics. Kickoff workshop to be scheduled with their CX team.',
  },
  {
    id: 'c-1039',
    name: 'Owen Tran',
    company: 'Merrow Labs',
    email: 'owen@merrowlabs.io',
    phone: '+1 (206) 555-0117',
    address: '1201 2nd Ave, Seattle, WA',
    type: 'Startup',
    status: 'Active',
    managerId: 'jm',
    industry: 'Retail Tech',
    website: 'merrowlabs.io',
    employees: '64',
    annualValue: 54000,
    lastContact: '2026-12-07',
    createdAt: '2025-09-21',
    notes: 'Retail Analytics Suite 94% complete. Interested in a phase-2 forecasting module.',
  },
  {
    id: 'c-1038',
    name: 'Sofia Lindqvist',
    company: 'Nordvik Energy',
    email: 'sofia.lindqvist@nordvik.se',
    phone: '+46 8 555 120 44',
    address: 'Sveavägen 44, Stockholm, SE',
    type: 'Enterprise',
    status: 'Interested',
    managerId: 'ao',
    industry: 'Energy',
    website: 'nordvik.se',
    employees: '2,100',
    annualValue: 120000,
    lastContact: '2026-12-05',
    createdAt: '2026-11-18',
    followUpDue: '2026-12-11',
    notes: 'Requested a proposal for an ESG reporting dashboard. Budget approval expected in Q1.',
  },
  {
    id: 'c-1037',
    name: 'Daniel Osei',
    company: 'Kumasi Craft Co.',
    email: 'daniel@kumasicraft.co',
    phone: '+233 30 555 0912',
    address: '12 Oxford St, Accra, GH',
    type: 'SMB',
    status: 'Contacted',
    managerId: 'tn',
    industry: 'Manufacturing',
    website: 'kumasicraft.co',
    employees: '38',
    annualValue: 18000,
    lastContact: '2026-12-04',
    createdAt: '2026-11-29',
    followUpDue: '2026-12-13',
    notes: 'Intro call done. Wants to digitise order tracking before wholesale season.',
  },
  {
    id: 'c-1036',
    name: 'Hannah Becker',
    company: 'Quill & Co',
    email: 'hannah@quillandco.design',
    phone: '+49 30 555 7781',
    address: 'Torstraße 109, Berlin, DE',
    type: 'Agency',
    status: 'Active',
    managerId: 'rk',
    industry: 'Creative Services',
    website: 'quillandco.design',
    employees: '22',
    annualValue: 31000,
    lastContact: '2026-11-28',
    createdAt: '2025-01-09',
    notes: 'White-label partner. Pays reliably but currently 14 days late on INV-2401.',
  },
  {
    id: 'c-1035',
    name: 'Ravi Menon',
    company: 'Atlas Freight',
    email: 'ravi.menon@atlasfreight.com',
    phone: '+1 (646) 555-0163',
    address: '75 Varick St, New York, NY',
    type: 'Enterprise',
    status: 'Active',
    managerId: 'rk',
    industry: 'Logistics',
    website: 'atlasfreight.com',
    employees: '5,800',
    annualValue: 210000,
    lastContact: '2026-12-10',
    createdAt: '2024-10-17',
    followUpDue: '2026-12-12',
    notes: 'Atlas Rebrand at risk — milestone 3 awaiting client approval on logo system v3.',
  },
  {
    id: 'c-1034',
    name: 'Grace Whitfield',
    company: 'Whitfield Legal',
    email: 'grace@whitfieldlegal.com',
    phone: '+44 20 7946 0321',
    address: '8 Bedford Row, London, UK',
    type: 'SMB',
    status: 'New',
    managerId: 'ao',
    industry: 'Legal',
    website: 'whitfieldlegal.com',
    employees: '45',
    annualValue: 24000,
    lastContact: '2026-12-10',
    createdAt: '2026-12-10',
    followUpDue: '2026-12-12',
    notes: 'Inbound via website. Looking for a client portal for case updates.',
  },
  {
    id: 'c-1033',
    name: 'Kenji Watanabe',
    company: 'Sora Mobility',
    email: 'kenji@soramobility.jp',
    phone: '+81 3 5550 1840',
    address: '2-1 Marunouchi, Tokyo, JP',
    type: 'Startup',
    status: 'Interested',
    managerId: 'jm',
    industry: 'Transportation',
    website: 'soramobility.jp',
    employees: '120',
    annualValue: 66000,
    lastContact: '2026-12-02',
    createdAt: '2026-11-05',
    notes: 'Demo went well. Needs SSO and Japanese localisation before procurement review.',
  },
  {
    id: 'c-1032',
    name: 'Lucía Fernández',
    company: 'Verde Market',
    email: 'lucia@verdemarket.mx',
    phone: '+52 55 5550 4412',
    address: 'Av. Reforma 222, Mexico City, MX',
    type: 'SMB',
    status: 'New',
    managerId: 'tn',
    industry: 'Grocery',
    website: 'verdemarket.mx',
    employees: '80',
    annualValue: 15000,
    lastContact: '2026-12-09',
    createdAt: '2026-12-08',
    notes: 'Referred by Merrow Labs. Wants inventory and loyalty reporting.',
  },
  {
    id: 'c-1031',
    name: 'Peter Vance',
    company: 'Vance Architects',
    email: 'peter@vancearch.studio',
    phone: '+1 (503) 555-0129',
    address: '310 NW Broadway, Portland, OR',
    type: 'Individual',
    status: 'Lost',
    managerId: 'rk',
    industry: 'Architecture',
    website: 'vancearch.studio',
    employees: '6',
    annualValue: 8000,
    lastContact: '2026-10-21',
    createdAt: '2026-08-14',
    notes: 'Chose a lower-cost competitor. Open to revisiting next fiscal year.',
  },
  {
    id: 'c-1030',
    name: 'Aisha Rahman',
    company: 'Crescent Capital',
    email: 'aisha.rahman@crescentcap.ae',
    phone: '+971 4 555 0177',
    address: 'DIFC Gate Village 3, Dubai, AE',
    type: 'Enterprise',
    status: 'Contacted',
    managerId: 'pk',
    industry: 'Financial Services',
    website: 'crescentcap.ae',
    employees: '410',
    annualValue: 135000,
    lastContact: '2026-12-03',
    createdAt: '2026-11-22',
    followUpDue: '2026-12-10',
    notes: 'Compliance team reviewing our security questionnaire. Chase for feedback.',
  },
  {
    id: 'c-1029',
    name: 'Tomás Silva',
    company: 'Lumen Studio',
    email: 'tomas@lumenstudio.pt',
    phone: '+351 21 555 0193',
    address: 'Rua Augusta 90, Lisbon, PT',
    type: 'Agency',
    status: 'Converted',
    managerId: 'jm',
    industry: 'Media',
    website: 'lumenstudio.pt',
    employees: '18',
    annualValue: 22000,
    lastContact: '2026-12-06',
    createdAt: '2026-10-30',
    notes: 'Signed 6-month engagement. Onboarding call booked for Dec 15.',
  },
  {
    id: 'c-1028',
    name: 'Chloe Martins',
    company: 'Harbor & Pine',
    email: 'chloe@harborandpine.com',
    phone: '+1 (617) 555-0154',
    address: '50 Milk St, Boston, MA',
    type: 'SMB',
    status: 'Lost',
    managerId: 'tn',
    industry: 'Real Estate',
    website: 'harborandpine.com',
    employees: '30',
    annualValue: 12000,
    lastContact: '2026-09-30',
    createdAt: '2026-07-11',
    notes: 'Project shelved after leadership change.',
  },
]

export const TODAY = '2026-12-11'

const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const shortDateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

export function formatDate(iso: string, short = false) {
  return (short ? shortDateFormatter : dateFormatter).format(new Date(`${iso}T00:00:00Z`))
}

export function daysBetween(fromIso: string, toIso: string) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000)
}

export function relativeDay(iso: string) {
  const diff = daysBetween(iso, TODAY)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff < 7) return `${diff} days ago`
  return formatDate(iso, true)
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)
}

export type TimelineEvent = { id: string; kind: 'call' | 'email' | 'meeting' | 'invoice' | 'note'; title: string; date: string }
export type AssociatedProject = { id: string; name: string; progress: number; status: 'On track' | 'At risk' | 'Completed' | 'Proposal' }
export type FollowUp = { id: string; date: string; channel: 'Call' | 'Email' | 'Meeting'; outcome: string; done: boolean }
export type InternalNote = { id: string; author: string; date: string; body: string }

export type ClientDetail = {
  timeline: TimelineEvent[]
  projects: AssociatedProject[]
  followUps: FollowUp[]
  notes: InternalNote[]
}

function shiftDate(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const projectNames: Record<string, AssociatedProject[]> = {
  'Brightwater Health': [
    { id: 'p1', name: 'Patient Portal 2.0', progress: 82, status: 'On track' },
    { id: 'p2', name: '2027 Retainer Renewal', progress: 10, status: 'Proposal' },
  ],
  'Halden Logistics': [{ id: 'p3', name: 'ERP Data Migration', progress: 41, status: 'On track' }],
  'Merrow Labs': [{ id: 'p4', name: 'Retail Analytics Suite', progress: 94, status: 'On track' }],
  'Atlas Freight': [
    { id: 'p5', name: 'Atlas Rebrand', progress: 58, status: 'At risk' },
    { id: 'p6', name: 'Fleet Ops Dashboard', progress: 100, status: 'Completed' },
  ],
  'Quill & Co': [{ id: 'p7', name: 'White-label Client Portal', progress: 100, status: 'Completed' }],
  'Solenne Hotels Group': [{ id: 'p8', name: 'Guest Analytics', progress: 5, status: 'On track' }],
}

export function getClientDetail(client: Client): ClientDetail {
  const manager = getManager(client.managerId)
  const isProspect = ['New', 'Contacted', 'Interested'].includes(client.status)

  const timeline = ([
    { id: 't1', kind: 'call', title: `Call with ${client.name.split(' ')[0]} — reviewed priorities`, date: client.lastContact },
    {
      id: 't2',
      kind: isProspect ? 'email' : 'invoice',
      title: isProspect ? 'Sent capabilities deck and case studies' : 'Invoice issued for monthly retainer',
      date: shiftDate(client.lastContact, -6),
    },
    { id: 't3', kind: 'meeting', title: `Discovery meeting led by ${manager.name}`, date: shiftDate(client.lastContact, -15) },
    { id: 't4', kind: 'note', title: `${client.company} added to CRM`, date: client.createdAt },
  ] satisfies TimelineEvent[]).filter((e) => e.date >= client.createdAt)

  const projects =
    projectNames[client.company] ??
    (client.status === 'Interested'
      ? [{ id: 'px', name: `${client.industry} Discovery Proposal`, progress: 15, status: 'Proposal' as const }]
      : [])

  const followUps: FollowUp[] = [
    ...(client.followUpDue
      ? [{ id: 'f0', date: client.followUpDue, channel: 'Call' as const, outcome: 'Scheduled check-in', done: false }]
      : []),
    { id: 'f1', date: client.lastContact, channel: 'Email', outcome: 'Shared recap and next steps', done: true },
    { id: 'f2', date: shiftDate(client.lastContact, -9), channel: 'Meeting', outcome: 'Aligned on scope and timeline', done: true },
  ]

  const notes: InternalNote[] = [{ id: 'n1', author: manager.name, date: client.lastContact, body: client.notes }]

  return { timeline, projects, followUps, notes }
}
