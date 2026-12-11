export const currentUser = {
  firstName: 'Amara',
  fullName: 'Amara Okafor',
  role: 'Managing Director',
  initials: 'AO',
  workspace: 'Okafor & Lane Consulting',
}

export type Kpi = {
  id: string
  label: string
  value: string
  delta: number
  deltaLabel: string
  trend: number[]
  icon: 'clients' | 'projects' | 'tasks' | 'revenue' | 'active' | 'leads' | 'followups'
}

export const kpis: Kpi[] = [
  {
    id: 'clients',
    label: 'Total Clients',
    value: '248',
    delta: 6.4,
    deltaLabel: '+15 this month',
    trend: [198, 204, 211, 215, 222, 229, 233, 240, 248],
    icon: 'clients',
  },
  {
    id: 'projects',
    label: 'Active Projects',
    value: '36',
    delta: 12.5,
    deltaLabel: '4 kicked off',
    trend: [24, 27, 26, 29, 31, 30, 33, 32, 36],
    icon: 'projects',
  },
  {
    id: 'tasks',
    label: 'Pending Tasks',
    value: '127',
    delta: -8.2,
    deltaLabel: '11 due today',
    trend: [152, 149, 146, 140, 141, 136, 133, 130, 127],
    icon: 'tasks',
  },
  {
    id: 'revenue',
    label: 'Monthly Revenue',
    value: '$184,320',
    delta: 9.1,
    deltaLabel: 'vs. $168,940',
    trend: [142, 151, 148, 159, 163, 158, 170, 169, 184],
    icon: 'revenue',
  },
]

export const revenueSeries = [
  { month: 'Jan', revenue: 121400, expenses: 82100 },
  { month: 'Feb', revenue: 128900, expenses: 84600 },
  { month: 'Mar', revenue: 134200, expenses: 88300 },
  { month: 'Apr', revenue: 131800, expenses: 86900 },
  { month: 'May', revenue: 142600, expenses: 90200 },
  { month: 'Jun', revenue: 151300, expenses: 94800 },
  { month: 'Jul', revenue: 148700, expenses: 96100 },
  { month: 'Aug', revenue: 159200, expenses: 98400 },
  { month: 'Sep', revenue: 163500, expenses: 101200 },
  { month: 'Oct', revenue: 158100, expenses: 99700 },
  { month: 'Nov', revenue: 168940, expenses: 104300 },
  { month: 'Dec', revenue: 184320, expenses: 108900 },
]

export type SmartAction = {
  id: string
  title: string
  detail: string
  priority: 'critical' | 'high' | 'normal'
  cta: string
  category: 'finance' | 'project' | 'team' | 'client'
}

export const smartActions: SmartAction[] = [
  {
    id: 'a1',
    title: '3 invoices overdue by 14+ days',
    detail: 'Halden Logistics, Merrow Labs and Quill & Co — $42,180 outstanding',
    priority: 'critical',
    cta: 'Send reminders',
    category: 'finance',
  },
  {
    id: 'a2',
    title: 'Atlas Rebrand is at risk',
    detail: 'Milestone 3 slipped 4 days; 6 tasks blocked on client approval',
    priority: 'high',
    cta: 'Review project',
    category: 'project',
  },
  {
    id: 'a3',
    title: '5 leave requests awaiting approval',
    detail: 'Overlaps with year-end delivery window (Dec 21 – Jan 2)',
    priority: 'high',
    cta: 'Approve or decline',
    category: 'team',
  },
  {
    id: 'a4',
    title: 'Renewal due: Brightwater Health',
    detail: 'Annual retainer ($96,000) expires in 9 days — no proposal sent',
    priority: 'normal',
    cta: 'Draft proposal',
    category: 'client',
  },
]

export type Project = {
  id: string
  name: string
  client: string
  progress: number
  status: 'On track' | 'At risk' | 'Ahead'
  due: string
  team: string[]
}

export const projects: Project[] = [
  {
    id: 'p1',
    name: 'Atlas Rebrand',
    client: 'Atlas Freight',
    progress: 58,
    status: 'At risk',
    due: 'Dec 22',
    team: ['JM', 'RK', 'LS'],
  },
  {
    id: 'p2',
    name: 'Patient Portal 2.0',
    client: 'Brightwater Health',
    progress: 82,
    status: 'On track',
    due: 'Jan 08',
    team: ['AO', 'TN', 'DV', 'MB'],
  },
  {
    id: 'p3',
    name: 'ERP Data Migration',
    client: 'Halden Logistics',
    progress: 41,
    status: 'On track',
    due: 'Feb 14',
    team: ['PK', 'SY'],
  },
  {
    id: 'p4',
    name: 'Retail Analytics Suite',
    client: 'Merrow Labs',
    progress: 94,
    status: 'Ahead',
    due: 'Dec 18',
    team: ['LS', 'TN', 'JM'],
  },
]

export type Activity = {
  id: string
  actor: string
  initials: string
  action: string
  target: string
  time: string
  type: 'payment' | 'task' | 'client' | 'comment' | 'leave'
}

export const activities: Activity[] = [
  {
    id: 'r1',
    actor: 'System',
    initials: 'SY',
    action: 'recorded a payment of $18,400 from',
    target: 'Brightwater Health',
    time: '12 min ago',
    type: 'payment',
  },
  {
    id: 'r2',
    actor: 'Jonah Mercer',
    initials: 'JM',
    action: 'completed 4 tasks in',
    target: 'Retail Analytics Suite',
    time: '48 min ago',
    type: 'task',
  },
  {
    id: 'r3',
    actor: 'Priya Kapoor',
    initials: 'PK',
    action: 'added a new client',
    target: 'Solenne Hotels Group',
    time: '2 h ago',
    type: 'client',
  },
  {
    id: 'r4',
    actor: 'Rafael King',
    initials: 'RK',
    action: 'left a comment on',
    target: 'Atlas Rebrand · Logo system v3',
    time: '3 h ago',
    type: 'comment',
  },
  {
    id: 'r5',
    actor: 'Thandiwe Nkosi',
    initials: 'TN',
    action: 'requested annual leave for',
    target: 'Dec 23 – Dec 30',
    time: 'Yesterday',
    type: 'leave',
  },
]

export type Deadline = {
  id: string
  title: string
  project: string
  day: string
  month: string
  daysLeft: number
}

export const deadlines: Deadline[] = [
  { id: 'd1', title: 'Final dashboard handoff', project: 'Retail Analytics Suite', day: '14', month: 'Dec', daysLeft: 3 },
  { id: 'd2', title: 'Brand guidelines review', project: 'Atlas Rebrand', day: '16', month: 'Dec', daysLeft: 5 },
  { id: 'd3', title: 'Q4 board report', project: 'Internal', day: '19', month: 'Dec', daysLeft: 8 },
  { id: 'd4', title: 'UAT sign-off', project: 'Patient Portal 2.0', day: '05', month: 'Jan', daysLeft: 25 },
]

export type Invoice = {
  id: string
  number: string
  client: string
  amount: number
  status: 'Paid' | 'Pending' | 'Overdue'
  date: string
}

export const invoiceTotals = {
  paid: 412600,
  pending: 86450,
  overdue: 42180,
}

export const recentInvoices: Invoice[] = [
  { id: 'i1', number: 'INV-2418', client: 'Brightwater Health', amount: 18400, status: 'Paid', date: 'Dec 11' },
  { id: 'i2', number: 'INV-2417', client: 'Solenne Hotels', amount: 24750, status: 'Pending', date: 'Dec 09' },
  { id: 'i3', number: 'INV-2409', client: 'Halden Logistics', amount: 21300, status: 'Overdue', date: 'Nov 24' },
  { id: 'i4', number: 'INV-2405', client: 'Merrow Labs', amount: 12880, status: 'Overdue', date: 'Nov 21' },
]

export function formatCurrency(value: number, compact = false) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: compact ? 1 : 0,
    notation: compact ? 'compact' : 'standard',
  }).format(value)
}
