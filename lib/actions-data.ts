export type ActionCategory = 'finance' | 'project' | 'team' | 'client'
export type ActionPriority = 'critical' | 'high' | 'normal'
export type ActionState = 'open' | 'snoozed' | 'resolved'

export type ActionItem = {
  id: string
  title: string
  detail: string
  category: ActionCategory
  priority: ActionPriority
  state: ActionState
  cta: string
  targetHref: string
  dueLabel: string
  ownerId: string
  impact?: string
}

export const actionCategoryLabels: Record<ActionCategory, string> = {
  finance: 'Finance',
  project: 'Projects',
  team: 'Team',
  client: 'Clients',
}

export const initialActions: ActionItem[] = [
  {
    id: 'act-1',
    title: '3 invoices overdue by 14+ days',
    detail: 'Halden Logistics (INV-2409), Merrow Labs (INV-2405) and Quill & Co (INV-2401) total $42,180 outstanding.',
    category: 'finance',
    priority: 'critical',
    state: 'open',
    cta: 'Open ledger & remind',
    targetHref: '/invoices',
    dueLabel: 'Due today',
    ownerId: 'ao',
    impact: '$42,180 overdue',
  },
  {
    id: 'act-2',
    title: 'Atlas Rebrand milestone 3 is at risk',
    detail: 'Packaging & livery system slipped 4 days; 6 downstream tasks remain blocked on client approval.',
    category: 'project',
    priority: 'high',
    state: 'open',
    cta: 'Review project',
    targetHref: '/projects/atlas-rebrand',
    dueLabel: 'Slipped 4d',
    ownerId: 'jm',
    impact: '6 tasks blocked',
  },
  {
    id: 'act-3',
    title: '5 leave requests awaiting approval',
    detail: 'Requested dates overlap with the Dec 21 – Jan 2 year-end delivery window across Design and Engineering.',
    category: 'team',
    priority: 'high',
    state: 'open',
    cta: 'Review leave requests',
    targetHref: '/attendance',
    dueLabel: 'Coverage check',
    ownerId: 'ao',
    impact: '3 teams affected',
  },
  {
    id: 'act-4',
    title: 'Annual retainer renewal: Brightwater Health',
    detail: 'Annual retainer ($96,000) expires in 9 days — renewal proposal has not been issued yet.',
    category: 'client',
    priority: 'normal',
    state: 'open',
    cta: 'Open client record',
    targetHref: '/clients',
    dueLabel: '9 days left',
    ownerId: 'pk',
    impact: '$96,000 ARR',
  },
  {
    id: 'act-5',
    title: 'Timezone bug blocking Patient Portal UAT',
    detail: 'Appointment SMS reminders are firing in UTC for Pacific/Auckland users; patch needs staging sign-off.',
    category: 'project',
    priority: 'critical',
    state: 'open',
    cta: 'Inspect tasks',
    targetHref: '/tasks',
    dueLabel: 'Due today',
    ownerId: 'dv',
    impact: 'UAT blocker',
  },
  {
    id: 'act-6',
    title: 'Crescent Capital security questionnaire overdue',
    detail: 'Compliance team has had the SOC2 / SSO packet for 8 days without feedback; $135k pipeline opportunity.',
    category: 'client',
    priority: 'high',
    state: 'open',
    cta: 'Follow up in CRM',
    targetHref: '/clients',
    dueLabel: '2d overdue',
    ownerId: 'pk',
    impact: '$135,000 pipeline',
  },
  {
    id: 'act-7',
    title: 'Dario Vance at 98% weekly allocation',
    detail: 'Assigned across Patient Portal 2.0, ERP Data Migration and Demand Forecasting Pilot simultaneously.',
    category: 'team',
    priority: 'normal',
    state: 'snoozed',
    cta: 'Rebalance capacity',
    targetHref: '/team',
    dueLabel: 'Next sprint',
    ownerId: 'tn',
    impact: '39 / 40h booked',
  },
  {
    id: 'act-8',
    title: 'Draft INV-2419 ready for Brightwater Q1',
    detail: 'Q1 2027 Managed Product Retainer ($24,000) drafted and ready for final review before dispatch.',
    category: 'finance',
    priority: 'normal',
    state: 'open',
    cta: 'Review draft invoice',
    targetHref: '/invoices',
    dueLabel: 'Before Jan 10',
    ownerId: 'ao',
    impact: '$24,000 billing',
  },
]
