export const NOTIFICATION_CATEGORIES = [
  'task',
  'project',
  'crm',
  'hr',
  'attendance',
  'finance',
  'payroll',
  'billing',
  'announcement',
  'system',
  'team',
  'client',
] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]

export const PRIMARY_NOTIFICATION_CATEGORIES = [
  'task',
  'project',
  'crm',
  'hr',
  'attendance',
  'finance',
  'payroll',
  'billing',
  'announcement',
  'system',
] as const
export type PrimaryNotificationCategory = (typeof PRIMARY_NOTIFICATION_CATEGORIES)[number]

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  task: 'Tasks',
  project: 'Projects',
  crm: 'CRM & Leads',
  hr: 'HR & Employees',
  attendance: 'Attendance & Leave',
  finance: 'Invoices & Finance',
  payroll: 'Payroll',
  billing: 'Subscription & Billing',
  announcement: 'Announcements',
  system: 'System',
  team: 'Team',
  client: 'Clients',
}

export const NOTIFICATION_PRIORITIES = ['critical', 'high', 'normal', 'low'] as const
export type NotificationPriority = (typeof NOTIFICATION_PRIORITIES)[number]

export type NotificationRecord = {
  id: string
  userId?: string
  title: string
  detail: string
  href: string
  category: NotificationCategory
  priority: NotificationPriority
  eventType?: string
  isActionItem: boolean
  read: boolean
  emailStatus: 'none' | 'sent' | 'failed' | 'skipped'
  emailError?: string
  createdAt: string
}

export type NotificationPreferences = {
  emailEnabled: boolean
  inAppEnabled: boolean
  categories: Record<PrimaryNotificationCategory, boolean>
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  emailEnabled: true,
  inAppEnabled: true,
  categories: {
    task: true,
    project: true,
    crm: true,
    hr: true,
    attendance: true,
    finance: true,
    payroll: true,
    billing: true,
    announcement: true,
    system: true,
  },
}

export type EmailLogItem = {
  id: string
  to: string
  subject: string
  category: string
  eventType: string
  status: 'sent' | 'failed' | 'skipped'
  providerMessageId: string
  error: string
  createdAt: string
}
