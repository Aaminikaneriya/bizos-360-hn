export type AdminUserStatus = 'active' | 'suspended' | 'deactivated'

export type AdminUser = {
  id: string
  name: string
  email: string
  initials: string
  emailVerified: boolean
  registeredAt: string
  lastActiveAt: string
  workspaceName: string
  workspaceRole: 'Owner' | 'Admin' | 'Manager' | 'Employee'
  status: AdminUserStatus
  country: string
}

export type AdminWorkspaceStatus = 'active' | 'trial' | 'suspended'

export type AdminWorkspace = {
  id: string
  name: string
  slug: string
  ownerName: string
  ownerEmail: string
  planName: 'Free' | 'Starter' | 'Professional' | 'Business'
  billingCycle: 'monthly' | 'yearly'
  status: AdminWorkspaceStatus
  memberCount: number
  seatLimit: number
  mrrUsd: number
  createdAt: string
  region: string
}

export type ModuleKey =
  | 'crm'
  | 'projects'
  | 'tasks'
  | 'team'
  | 'invoices'
  | 'attendance'
  | 'reports'
  | 'announcements'

export const ALL_PLATFORM_MODULES: { key: ModuleKey; label: string }[] = [
  { key: 'crm', label: 'Clients & CRM' },
  { key: 'projects', label: 'Projects' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'team', label: 'Team Directory' },
  { key: 'invoices', label: 'Invoices & Payments' },
  { key: 'attendance', label: 'Attendance & Leave' },
  { key: 'reports', label: 'Reports & Analytics' },
  { key: 'announcements', label: 'Announcements' },
]

export type AdminPlan = {
  id: string
  name: string
  tagline: string
  monthlyPriceUsd: number
  yearlyPriceUsd: number
  maxSeats: number
  storageGb: number
  active: boolean
  highlighted?: boolean
  features: string[]
  modules: Record<ModuleKey, boolean>
}

export type SubscriptionStatus = 'active' | 'expired' | 'cancelled' | 'trialing'

export type AdminSubscription = {
  id: string
  workspaceId: string
  workspaceName: string
  ownerEmail: string
  planName: string
  billingCycle: 'monthly' | 'yearly'
  amountUsd: number
  status: SubscriptionStatus
  startedAt: string
  renewsAt: string
}

export type PaymentStatus = 'succeeded' | 'pending' | 'failed'

export type AdminPayment = {
  id: string
  reference: string
  workspaceName: string
  customerEmail: string
  planName: string
  amount: number
  currency: 'USD' | 'EUR' | 'GBP'
  status: PaymentStatus
  method: string
  paidAt: string
  invoiceNumber?: string
  invoiceItems?: { description: string; qty: number; unitPrice: number }[]
}

export type TicketStatus = 'Open' | 'In Progress' | 'Waiting on Customer' | 'Resolved' | 'Closed'
export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Urgent'

export type SupportTicket = {
  id: string
  ticketNumber: string
  subject: string
  workspaceName: string
  requesterName: string
  requesterEmail: string
  category: 'Billing' | 'Access & Auth' | 'Technical' | 'Data & Export'
  priority: TicketPriority
  status: TicketStatus
  createdAt: string
  updatedAt: string
  message: string
}

export type InquiryStatus = 'New' | 'Reviewed' | 'Replied' | 'Archived'

export type ContactInquiry = {
  id: string
  name: string
  email: string
  company: string
  teamSize: string
  subject: string
  message: string
  sourcePage: string
  status: InquiryStatus
  submittedAt: string
}

export type ActivityCategory = 'Auth' | 'User' | 'Workspace' | 'Plan' | 'Subscription' | 'Settings'

export type AdminActivityLog = {
  id: string
  actor: string
  action: string
  target: string
  category: ActivityCategory
  ipAddress: string
  timestamp: string
}

export const revenueSeriesPreview = [
  { month: 'Jul', revenue: 18400, subscriptions: 142 },
  { month: 'Aug', revenue: 21200, subscriptions: 161 },
  { month: 'Sep', revenue: 24900, subscriptions: 184 },
  { month: 'Oct', revenue: 28600, subscriptions: 205 },
  { month: 'Nov', revenue: 32400, subscriptions: 229 },
  { month: 'Dec', revenue: 36850, subscriptions: 254 },
]

export const initialAdminUsers: AdminUser[] = [
  {
    id: 'usr-101',
    name: 'Amara Okafor',
    email: 'amara@okaforlane.com',
    initials: 'AO',
    emailVerified: true,
    registeredAt: '2026-08-14',
    lastActiveAt: '2026-12-14 09:40',
    workspaceName: 'Okafor & Lane Consulting',
    workspaceRole: 'Owner',
    status: 'active',
    country: 'United Kingdom',
  },
  {
    id: 'usr-102',
    name: 'Sofia Lindqvist',
    email: 'sofia@nordvikadvisory.se',
    initials: 'SL',
    emailVerified: true,
    registeredAt: '2026-09-02',
    lastActiveAt: '2026-12-14 08:15',
    workspaceName: 'Nordvik Advisory Group',
    workspaceRole: 'Owner',
    status: 'active',
    country: 'Sweden',
  },
  {
    id: 'usr-103',
    name: 'Dario Santoro',
    email: 'dario@okaforlane.com',
    initials: 'DS',
    emailVerified: true,
    registeredAt: '2026-09-18',
    lastActiveAt: '2026-12-13 17:50',
    workspaceName: 'Okafor & Lane Consulting',
    workspaceRole: 'Employee',
    status: 'active',
    country: 'Italy',
  },
  {
    id: 'usr-104',
    name: 'Mateo Alvarez',
    email: 'mateo@solsticeops.io',
    initials: 'MA',
    emailVerified: false,
    registeredAt: '2026-12-09',
    lastActiveAt: '2026-12-10 14:22',
    workspaceName: 'Solstice Operations',
    workspaceRole: 'Owner',
    status: 'active',
    country: 'Spain',
  },
  {
    id: 'usr-105',
    name: 'Hannah Becker',
    email: 'hannah@rheinwerk.de',
    initials: 'HB',
    emailVerified: true,
    registeredAt: '2026-10-11',
    lastActiveAt: '2026-11-28 11:05',
    workspaceName: 'Rheinwerk Studio GmbH',
    workspaceRole: 'Admin',
    status: 'suspended',
    country: 'Germany',
  },
  {
    id: 'usr-106',
    name: 'Kenji Takahashi',
    email: 'kenji@kuroda-design.jp',
    initials: 'KT',
    emailVerified: true,
    registeredAt: '2026-07-29',
    lastActiveAt: '2026-10-04 06:12',
    workspaceName: 'Kuroda Design Partners',
    workspaceRole: 'Owner',
    status: 'deactivated',
    country: 'Japan',
  },
  {
    id: 'usr-107',
    name: 'Claire Moreau',
    email: 'claire@atelier-moreau.fr',
    initials: 'CM',
    emailVerified: true,
    registeredAt: '2026-12-12',
    lastActiveAt: '2026-12-14 10:02',
    workspaceName: 'Atelier Moreau SARL',
    workspaceRole: 'Owner',
    status: 'active',
    country: 'France',
  },
]

export const initialAdminWorkspaces: AdminWorkspace[] = [
  {
    id: 'ws-201',
    name: 'Okafor & Lane Consulting',
    slug: 'okafor-lane',
    ownerName: 'Amara Okafor',
    ownerEmail: 'amara@okaforlane.com',
    planName: 'Business',
    billingCycle: 'yearly',
    status: 'active',
    memberCount: 24,
    seatLimit: 50,
    mrrUsd: 149,
    createdAt: '2026-08-14',
    region: 'EU-West (London)',
  },
  {
    id: 'ws-202',
    name: 'Nordvik Advisory Group',
    slug: 'nordvik-advisory',
    ownerName: 'Sofia Lindqvist',
    ownerEmail: 'sofia@nordvikadvisory.se',
    planName: 'Professional',
    billingCycle: 'monthly',
    status: 'active',
    memberCount: 14,
    seatLimit: 25,
    mrrUsd: 79,
    createdAt: '2026-09-02',
    region: 'EU-North (Stockholm)',
  },
  {
    id: 'ws-203',
    name: 'Atelier Moreau SARL',
    slug: 'atelier-moreau',
    ownerName: 'Claire Moreau',
    ownerEmail: 'claire@atelier-moreau.fr',
    planName: 'Starter',
    billingCycle: 'monthly',
    status: 'trial',
    memberCount: 6,
    seatLimit: 10,
    mrrUsd: 29,
    createdAt: '2026-12-12',
    region: 'EU-Central (Paris)',
  },
  {
    id: 'ws-204',
    name: 'Solstice Operations',
    slug: 'solstice-ops',
    ownerName: 'Mateo Alvarez',
    ownerEmail: 'mateo@solsticeops.io',
    planName: 'Free',
    billingCycle: 'monthly',
    status: 'active',
    memberCount: 3,
    seatLimit: 5,
    mrrUsd: 0,
    createdAt: '2026-12-09',
    region: 'EU-South (Madrid)',
  },
  {
    id: 'ws-205',
    name: 'Rheinwerk Studio GmbH',
    slug: 'rheinwerk-studio',
    ownerName: 'Hannah Becker',
    ownerEmail: 'hannah@rheinwerk.de',
    planName: 'Professional',
    billingCycle: 'monthly',
    status: 'suspended',
    memberCount: 11,
    seatLimit: 25,
    mrrUsd: 79,
    createdAt: '2026-10-11',
    region: 'EU-Central (Frankfurt)',
  },
]

export const initialAdminPlans: AdminPlan[] = [
  {
    id: 'plan-free',
    name: 'Free',
    tagline: 'For solo founders exploring BizOS 360',
    monthlyPriceUsd: 0,
    yearlyPriceUsd: 0,
    maxSeats: 5,
    storageGb: 2,
    active: true,
    features: ['Up to 5 team seats', 'Core CRM & Tasks', '2 GB document storage'],
    modules: {
      crm: true,
      projects: true,
      tasks: true,
      team: true,
      invoices: false,
      attendance: false,
      reports: false,
      announcements: true,
    },
  },
  {
    id: 'plan-starter',
    name: 'Starter',
    tagline: 'Essential operations for growing boutiques',
    monthlyPriceUsd: 29,
    yearlyPriceUsd: 290,
    maxSeats: 10,
    storageGb: 25,
    active: true,
    features: ['Up to 10 team seats', 'Client invoicing & PDF exports', 'Attendance & PTO tracking'],
    modules: {
      crm: true,
      projects: true,
      tasks: true,
      team: true,
      invoices: true,
      attendance: true,
      reports: false,
      announcements: true,
    },
  },
  {
    id: 'plan-pro',
    name: 'Professional',
    tagline: 'Full operational suite for scaling teams',
    monthlyPriceUsd: 79,
    yearlyPriceUsd: 790,
    maxSeats: 25,
    storageGb: 100,
    active: true,
    highlighted: true,
    features: ['Up to 25 team seats', 'All 8 operational modules', 'Executive analytics & reports'],
    modules: {
      crm: true,
      projects: true,
      tasks: true,
      team: true,
      invoices: true,
      attendance: true,
      reports: true,
      announcements: true,
    },
  },
  {
    id: 'plan-business',
    name: 'Business',
    tagline: 'Multi-hub governance & priority controls',
    monthlyPriceUsd: 149,
    yearlyPriceUsd: 1490,
    maxSeats: 50,
    storageGb: 500,
    active: true,
    features: ['Up to 50 team seats', 'Role-based workspace isolation', 'Priority onboarding support'],
    modules: {
      crm: true,
      projects: true,
      tasks: true,
      team: true,
      invoices: true,
      attendance: true,
      reports: true,
      announcements: true,
    },
  },
]

export const initialAdminSubscriptions: AdminSubscription[] = [
  {
    id: 'sub-301',
    workspaceId: 'ws-201',
    workspaceName: 'Okafor & Lane Consulting',
    ownerEmail: 'amara@okaforlane.com',
    planName: 'Business',
    billingCycle: 'yearly',
    amountUsd: 1490,
    status: 'active',
    startedAt: '2026-08-14',
    renewsAt: '2027-08-14',
  },
  {
    id: 'sub-302',
    workspaceId: 'ws-202',
    workspaceName: 'Nordvik Advisory Group',
    ownerEmail: 'sofia@nordvikadvisory.se',
    planName: 'Professional',
    billingCycle: 'monthly',
    amountUsd: 79,
    status: 'active',
    startedAt: '2026-09-02',
    renewsAt: '2027-01-02',
  },
  {
    id: 'sub-303',
    workspaceId: 'ws-203',
    workspaceName: 'Atelier Moreau SARL',
    ownerEmail: 'claire@atelier-moreau.fr',
    planName: 'Starter',
    billingCycle: 'monthly',
    amountUsd: 29,
    status: 'trialing',
    startedAt: '2026-12-12',
    renewsAt: '2026-12-26',
  },
  {
    id: 'sub-304',
    workspaceId: 'ws-205',
    workspaceName: 'Rheinwerk Studio GmbH',
    ownerEmail: 'hannah@rheinwerk.de',
    planName: 'Professional',
    billingCycle: 'monthly',
    amountUsd: 79,
    status: 'expired',
    startedAt: '2026-10-11',
    renewsAt: '2026-12-11',
  },
  {
    id: 'sub-305',
    workspaceId: 'ws-206',
    workspaceName: 'Kuroda Design Partners',
    ownerEmail: 'kenji@kuroda-design.jp',
    planName: 'Starter',
    billingCycle: 'monthly',
    amountUsd: 29,
    status: 'cancelled',
    startedAt: '2026-07-29',
    renewsAt: '2026-10-29',
  },
]

export const initialAdminPayments: AdminPayment[] = [
  {
    id: 'pay-401',
    reference: 'TXN-894210-UK',
    workspaceName: 'Okafor & Lane Consulting',
    customerEmail: 'amara@okaforlane.com',
    planName: 'Business (Yearly)',
    amount: 1490,
    currency: 'USD',
    status: 'succeeded',
    method: 'Visa •••• 4242',
    paidAt: '2026-12-14 08:12',
    invoiceNumber: 'BIZ-INV-2026-0891',
    invoiceItems: [
      { description: 'BizOS 360 Business Plan — Annual Workspace License', qty: 1, unitPrice: 1490 },
    ],
  },
  {
    id: 'pay-402',
    reference: 'TXN-894188-SE',
    workspaceName: 'Nordvik Advisory Group',
    customerEmail: 'sofia@nordvikadvisory.se',
    planName: 'Professional (Monthly)',
    amount: 79,
    currency: 'USD',
    status: 'succeeded',
    method: 'Mastercard •••• 8819',
    paidAt: '2026-12-13 19:45',
    invoiceNumber: 'BIZ-INV-2026-0884',
    invoiceItems: [
      { description: 'BizOS 360 Professional Plan — Monthly Renewal', qty: 1, unitPrice: 79 },
    ],
  },
  {
    id: 'pay-403',
    reference: 'TXN-894142-FR',
    workspaceName: 'Atelier Moreau SARL',
    customerEmail: 'claire@atelier-moreau.fr',
    planName: 'Starter (Monthly)',
    amount: 29,
    currency: 'EUR',
    status: 'pending',
    method: 'SEPA Direct Debit',
    paidAt: '2026-12-13 11:20',
  },
  {
    id: 'pay-404',
    reference: 'TXN-893990-DE',
    workspaceName: 'Rheinwerk Studio GmbH',
    customerEmail: 'hannah@rheinwerk.de',
    planName: 'Professional (Monthly)',
    amount: 79,
    currency: 'EUR',
    status: 'failed',
    method: 'Visa •••• 1004',
    paidAt: '2026-12-11 04:05',
  },
  {
    id: 'pay-405',
    reference: 'TXN-893711-GB',
    workspaceName: 'Mercer & Finch Advisory',
    customerEmail: 'billing@mercerfinch.co.uk',
    planName: 'Business (Monthly)',
    amount: 149,
    currency: 'GBP',
    status: 'succeeded',
    method: 'Corporate Amex •••• 3001',
    paidAt: '2026-12-09 15:30',
    invoiceNumber: 'BIZ-INV-2026-0869',
    invoiceItems: [
      { description: 'BizOS 360 Business Plan — Monthly Renewal', qty: 1, unitPrice: 149 },
    ],
  },
]

export const initialSupportTickets: SupportTicket[] = [
  {
    id: 'tkt-501',
    ticketNumber: 'SUP-1048',
    subject: 'Need VAT tax ID added to annual PDF receipts',
    workspaceName: 'Nordvik Advisory Group',
    requesterName: 'Sofia Lindqvist',
    requesterEmail: 'sofia@nordvikadvisory.se',
    category: 'Billing',
    priority: 'High',
    status: 'Open',
    createdAt: '2026-12-14 07:50',
    updatedAt: '2026-12-14 07:50',
    message:
      'Hello BizOS team, our accounting team in Stockholm requires our Swedish VAT registration number SE559123456701 on our monthly subscription invoices.',
  },
  {
    id: 'tkt-502',
    ticketNumber: 'SUP-1045',
    subject: 'Team invite email stuck in corporate quarantine',
    workspaceName: 'Okafor & Lane Consulting',
    requesterName: 'Amara Okafor',
    requesterEmail: 'amara@okaforlane.com',
    category: 'Access & Auth',
    priority: 'Medium',
    status: 'In Progress',
    createdAt: '2026-12-13 14:15',
    updatedAt: '2026-12-14 09:10',
    message:
      'Two new consultants joined this week and their domain mail filter held the initial workspace invitation. Can you verify DKIM alignment for our custom domain?',
  },
  {
    id: 'tkt-503',
    ticketNumber: 'SUP-1039',
    subject: 'Card declined after corporate card replacement',
    workspaceName: 'Rheinwerk Studio GmbH',
    requesterName: 'Hannah Becker',
    requesterEmail: 'hannah@rheinwerk.de',
    category: 'Billing',
    priority: 'Urgent',
    status: 'Waiting on Customer',
    createdAt: '2026-12-11 09:05',
    updatedAt: '2026-12-12 16:40',
    message:
      'Our workspace went into grace period when our company Visa expired. We will enter the new card once finance approves.',
  },
  {
    id: 'tkt-504',
    ticketNumber: 'SUP-1032',
    subject: 'CSV export columns for quarterly attendance report',
    workspaceName: 'Atelier Moreau SARL',
    requesterName: 'Claire Moreau',
    requesterEmail: 'claire@atelier-moreau.fr',
    category: 'Data & Export',
    priority: 'Low',
    status: 'Resolved',
    createdAt: '2026-12-08 11:30',
    updatedAt: '2026-12-09 10:20',
    message:
      'Question about whether remote check-in timestamps export in UTC or workspace local timezone.',
  },
]

export const initialContactInquiries: ContactInquiry[] = [
  {
    id: 'inq-601',
    name: 'Henrik Solberg',
    email: 'h.solberg@bergenmarine.no',
    company: 'Bergen Marine Engineering',
    teamSize: '35–75 employees',
    subject: 'Multi-entity workspace pricing for 60 staff',
    message:
      'We run three regional consulting subsidiaries across Norway and the UK. Does BizOS 360 support consolidated executive reporting on the Business tier?',
    sourcePage: '/pricing',
    status: 'New',
    submittedAt: '2026-12-14 09:12',
  },
  {
    id: 'inq-602',
    name: 'Nadia Al-Mansoor',
    email: 'nadia@crescentventures.ae',
    company: 'Crescent Advisory Partners',
    teamSize: '15–30 employees',
    subject: 'Demo request & migration from spreadsheets',
    message:
      'Looking to consolidate client CRM, retainer invoicing, and PTO approvals before Q1 2027. Can we schedule a 20-minute walkthrough?',
    sourcePage: '/',
    status: 'Reviewed',
    submittedAt: '2026-12-13 13:40',
  },
  {
    id: 'inq-603',
    name: 'Lucas Meyer',
    email: 'lucas@meyerarch.ch',
    company: 'Meyer Architecture Zurich',
    teamSize: '10–20 employees',
    subject: 'Custom invoice numbering format',
    message:
      'Our Swiss practice requires sequential invoice codes starting at 2027-001. Is that configurable in Settings?',
    sourcePage: '/pricing',
    status: 'Replied',
    submittedAt: '2026-12-11 16:05',
  },
]

export const initialAdminLogs: AdminActivityLog[] = [
  {
    id: 'log-701',
    actor: 'Super Admin',
    action: 'Signed in to Super Admin preview console',
    target: 'Session #ADM-902',
    category: 'Auth',
    ipAddress: '127.0.0.1',
    timestamp: '2026-12-14 09:30',
  },
  {
    id: 'log-702',
    actor: 'Super Admin',
    action: 'Suspended workspace pending invoice settlement',
    target: 'Rheinwerk Studio GmbH',
    category: 'Workspace',
    ipAddress: '127.0.0.1',
    timestamp: '2026-12-12 18:10',
  },
  {
    id: 'log-703',
    actor: 'Super Admin',
    action: 'Updated Business plan seat limit from 40 to 50',
    target: 'Plan: Business',
    category: 'Plan',
    ipAddress: '127.0.0.1',
    timestamp: '2026-12-10 15:24',
  },
  {
    id: 'log-704',
    actor: 'Super Admin',
    action: 'Suspended user account on workspace admin request',
    target: 'hannah@rheinwerk.de',
    category: 'User',
    ipAddress: '127.0.0.1',
    timestamp: '2026-12-09 11:45',
  },
  {
    id: 'log-705',
    actor: 'Super Admin',
    action: 'Enabled global workspace audit retention policy (365d)',
    target: 'Platform Configuration',
    category: 'Settings',
    ipAddress: '127.0.0.1',
    timestamp: '2026-12-05 14:02',
  },
]
