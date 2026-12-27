export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done'
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low'
export type TaskView = 'list' | 'kanban' | 'calendar'

export type Member = {
  id: string
  name: string
  initials: string
  role: string
}

export type Subtask = { id: string; title: string; done: boolean }

export type TaskComment = {
  id: string
  authorId: string
  authorName?: string
  authorInitials?: string
  body: string
  time: string
}

export type Task = {
  id: string
  key: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  assigneeId: string
  assigneeName?: string
  assigneeInitials?: string
  projectId?: string
  project: string
  dueDate: string
  tags: string[]
  subtasks: Subtask[]
  comments: TaskComment[]
}

export const statusOrder: TaskStatus[] = ['todo', 'in_progress', 'review', 'done']
export const priorityOrder: TaskPriority[] = ['urgent', 'high', 'medium', 'low']

export const statusLabels: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  review: 'In review',
  done: 'Done',
}

export const priorityLabels: Record<TaskPriority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const members: Member[] = [
  { id: 'ao', name: 'Amara Okafor', initials: 'AO', role: 'Managing Director' },
  { id: 'jm', name: 'Jonah Mercer', initials: 'JM', role: 'Design Lead' },
  { id: 'rk', name: 'Rafael King', initials: 'RK', role: 'Brand Strategist' },
  { id: 'ls', name: 'Lena Strauss', initials: 'LS', role: 'Data Analyst' },
  { id: 'tn', name: 'Thandiwe Nkosi', initials: 'TN', role: 'Product Manager' },
  { id: 'pk', name: 'Priya Kapoor', initials: 'PK', role: 'Account Manager' },
  { id: 'dv', name: 'Dario Vance', initials: 'DV', role: 'Engineer' },
  { id: 'mb', name: 'Maya Brooks', initials: 'MB', role: 'QA Specialist' },
]

export const currentMemberId = 'ao'

export const taskProjects = [
  'Atlas Rebrand',
  'Patient Portal 2.0',
  'ERP Data Migration',
  'Retail Analytics Suite',
  'Internal',
]

export function getMember(id: string) {
  return members.find((m) => m.id === id) ?? members[0]
}

export function toISODate(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseISODate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export function daysBetween(fromIso: string, toIso: string) {
  const ms = parseISODate(toIso).getTime() - parseISODate(fromIso).getTime()
  return Math.round(ms / 86_400_000)
}

export function formatDue(iso: string, todayIso: string) {
  const diff = daysBetween(todayIso, iso)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(parseISODate(iso))
}

export function isOverdue(task: Task, todayIso: string) {
  return task.status !== 'done' && task.dueDate < todayIso
}

type Seed = Omit<Task, 'id' | 'key' | 'dueDate' | 'subtasks' | 'comments'> & {
  due: number
  subtasks?: [string, boolean][]
  comments?: [string, string, string][]
}

const seeds: Seed[] = [
  {
    title: 'Final dashboard handoff',
    description: 'Package the retail analytics dashboards, export the Figma specs and record a short walkthrough for the Merrow Labs data team.',
    status: 'in_progress',
    priority: 'urgent',
    assigneeId: 'jm',
    project: 'Retail Analytics Suite',
    due: 2,
    tags: ['Delivery', 'Client'],
    subtasks: [['Export final specs', true], ['Record walkthrough video', true], ['Write handoff notes', false]],
    comments: [['ls', 'Data dictionary is attached in the shared drive.', '2 h ago']],
  },
  {
    title: 'Brand guidelines review',
    description: 'Walk Atlas Freight through the v3 logo system, colour palette and typography guidance. Capture all feedback in one round.',
    status: 'review',
    priority: 'high',
    assigneeId: 'rk',
    project: 'Atlas Rebrand',
    due: 4,
    tags: ['Review'],
    subtasks: [['Prepare presentation deck', true], ['Book client session', true]],
    comments: [
      ['rk', 'Logo system v3 is ready — left notes on the secondary marks.', '3 h ago'],
      ['ao', 'Looks strong. Let’s lead with the lockups.', '1 h ago'],
    ],
  },
  {
    title: 'Chase client approval on milestone 3',
    description: 'Six downstream tasks are blocked until Atlas Freight signs off milestone 3. Escalate to their marketing director if no reply.',
    status: 'todo',
    priority: 'urgent',
    assigneeId: 'pk',
    project: 'Atlas Rebrand',
    due: -2,
    tags: ['Blocked', 'Client'],
  },
  {
    title: 'Q4 board report',
    description: 'Compile revenue, utilisation and pipeline figures for the Q4 board pack.',
    status: 'in_progress',
    priority: 'high',
    assigneeId: 'ao',
    project: 'Internal',
    due: 7,
    tags: ['Finance'],
    subtasks: [['Pull revenue figures', true], ['Utilisation charts', false], ['Pipeline commentary', false]],
  },
  {
    title: 'UAT sign-off session',
    description: 'Run the user acceptance testing sign-off with Brightwater Health stakeholders.',
    status: 'todo',
    priority: 'high',
    assigneeId: 'tn',
    project: 'Patient Portal 2.0',
    due: 24,
    tags: ['Milestone'],
  },
  {
    title: 'Fix appointment reminder timezone bug',
    description: 'SMS reminders are sent in UTC instead of the patient’s local timezone for some regions.',
    status: 'in_progress',
    priority: 'urgent',
    assigneeId: 'dv',
    project: 'Patient Portal 2.0',
    due: 0,
    tags: ['Bug'],
    subtasks: [['Reproduce in staging', true], ['Patch scheduler', false], ['Regression test', false]],
    comments: [['mb', 'Confirmed on the Pacific/Auckland region.', '40 min ago']],
  },
  {
    title: 'Regression test suite for portal release',
    description: 'Run the full regression suite and log any failures against the release ticket.',
    status: 'todo',
    priority: 'medium',
    assigneeId: 'mb',
    project: 'Patient Portal 2.0',
    due: 3,
    tags: ['QA'],
  },
  {
    title: 'Map legacy inventory schema',
    description: 'Document field mappings from the Halden legacy ERP to the new data model.',
    status: 'in_progress',
    priority: 'medium',
    assigneeId: 'ls',
    project: 'ERP Data Migration',
    due: 6,
    tags: ['Data'],
    subtasks: [['Warehouse tables', true], ['Supplier tables', false]],
  },
  {
    title: 'Migration dry run #1',
    description: 'Execute the first full dry run of the ERP migration against the staging environment.',
    status: 'todo',
    priority: 'high',
    assigneeId: 'dv',
    project: 'ERP Data Migration',
    due: 12,
    tags: ['Data', 'Milestone'],
  },
  {
    title: 'Send overdue invoice reminders',
    description: 'Halden Logistics, Merrow Labs and Quill & Co are 14+ days overdue — $42,180 outstanding.',
    status: 'todo',
    priority: 'urgent',
    assigneeId: 'ao',
    project: 'Internal',
    due: 0,
    tags: ['Finance'],
  },
  {
    title: 'Draft Brightwater renewal proposal',
    description: 'Annual retainer ($96,000) expires in 9 days. Draft a renewal with an expanded support tier.',
    status: 'todo',
    priority: 'high',
    assigneeId: 'pk',
    project: 'Internal',
    due: 5,
    tags: ['Sales', 'Client'],
  },
  {
    title: 'Approve year-end leave requests',
    description: 'Five leave requests overlap with the Dec 21 – Jan 2 delivery window.',
    status: 'todo',
    priority: 'medium',
    assigneeId: 'ao',
    project: 'Internal',
    due: 1,
    tags: ['Team'],
  },
  {
    title: 'Packaging mockups for Atlas',
    description: 'Apply the new identity to shipping boxes, labels and vehicle livery mockups.',
    status: 'in_progress',
    priority: 'medium',
    assigneeId: 'jm',
    project: 'Atlas Rebrand',
    due: 9,
    tags: ['Design'],
  },
  {
    title: 'Store performance KPI definitions',
    description: 'Agree KPI definitions with Merrow Labs for basket size, footfall conversion and margin.',
    status: 'done',
    priority: 'medium',
    assigneeId: 'ls',
    project: 'Retail Analytics Suite',
    due: -4,
    tags: ['Data'],
  },
  {
    title: 'Accessibility audit of patient flows',
    description: 'WCAG 2.2 AA audit of booking, prescriptions and messaging flows.',
    status: 'review',
    priority: 'high',
    assigneeId: 'mb',
    project: 'Patient Portal 2.0',
    due: 2,
    tags: ['QA', 'Accessibility'],
  },
  {
    title: 'Onboard Solenne Hotels Group',
    description: 'Kick-off call, contract countersign and workspace setup for the new client.',
    status: 'in_progress',
    priority: 'medium',
    assigneeId: 'pk',
    project: 'Internal',
    due: 3,
    tags: ['Client'],
  },
  {
    title: 'Retail dashboard performance pass',
    description: 'Reduce initial dashboard load time below 2 seconds on the store-level view.',
    status: 'done',
    priority: 'high',
    assigneeId: 'dv',
    project: 'Retail Analytics Suite',
    due: -1,
    tags: ['Engineering'],
  },
  {
    title: 'Icon set for Atlas wayfinding',
    description: 'Design 48 wayfinding icons consistent with the new brand system.',
    status: 'todo',
    priority: 'low',
    assigneeId: 'rk',
    project: 'Atlas Rebrand',
    due: 15,
    tags: ['Design'],
  },
  {
    title: 'Update team capacity plan for January',
    description: 'Reflect approved leave and new project starts in the January capacity plan.',
    status: 'todo',
    priority: 'low',
    assigneeId: 'tn',
    project: 'Internal',
    due: 10,
    tags: ['Team'],
  },
  {
    title: 'Data validation scripts',
    description: 'Write row-count and checksum validation scripts for each migrated table.',
    status: 'review',
    priority: 'medium',
    assigneeId: 'ls',
    project: 'ERP Data Migration',
    due: 8,
    tags: ['Data', 'Engineering'],
  },
  {
    title: 'Publish December announcement',
    description: 'Holiday schedule, office closure dates and year-end thank you note.',
    status: 'done',
    priority: 'low',
    assigneeId: 'ao',
    project: 'Internal',
    due: -3,
    tags: ['Team'],
  },
]

export function createSeedTasks(today: Date): Task[] {
  return seeds.map((s, i) => ({
    id: `t${i + 1}`,
    key: `BZ-${140 + i}`,
    title: s.title,
    description: s.description,
    status: s.status,
    priority: s.priority,
    assigneeId: s.assigneeId,
    project: s.project,
    dueDate: toISODate(addDays(today, s.due)),
    tags: s.tags,
    subtasks: (s.subtasks ?? []).map(([title, done], j) => ({ id: `t${i + 1}-s${j}`, title, done })),
    comments: (s.comments ?? []).map(([authorId, body, time], j) => ({ id: `t${i + 1}-c${j}`, authorId, body, time })),
  }))
}
