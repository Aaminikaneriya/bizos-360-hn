export type PlanId = 'free' | 'starter' | 'professional' | 'business'
export type BillingCycle = 'monthly' | 'yearly'

export type PlanInfo = {
  id: PlanId
  name: string
  tagline: string
  monthlyUsd: number
  yearlyUsd: number
  seats: string
  seatLimit: number
  popular?: boolean
  cta: string
  features: string[]
}

export const plans: PlanInfo[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'For solo founders and early teams testing unified operations.',
    monthlyUsd: 0,
    yearlyUsd: 0,
    seats: 'Up to 2 seats',
    seatLimit: 2,
    cta: 'Start Free',
    features: [
      'Clients & CRM (up to 25 contacts)',
      'Task boards (List & Kanban)',
      'Up to 3 active projects',
      'Standard USD invoicing',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'Essential CRM, tasks and client billing for growing studios.',
    monthlyUsd: 29,
    yearlyUsd: 23,
    seats: 'Up to 10 seats',
    seatLimit: 10,
    cta: 'Choose Starter',
    features: [
      'Clients & CRM (up to 500 contacts)',
      'Tasks (List, Kanban & Calendar)',
      'Unlimited projects & milestones',
      'Email support & CSV exports',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    tagline: 'Multi-currency finance, team capacity and automated triage.',
    monthlyUsd: 79,
    yearlyUsd: 63,
    seats: 'Up to 25 seats',
    seatLimit: 25,
    cta: 'Choose Professional',
    features: [
      'Unlimited clients & deal pipelines',
      'Multi-currency invoices (USD, EUR, GBP)',
      'Team directory & utilization view',
      'Smart Action Center alerts',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    tagline: 'Complete operating system for multi-region consultancies.',
    monthlyUsd: 149,
    yearlyUsd: 119,
    seats: 'Up to 50 seats',
    seatLimit: 50,
    popular: true,
    cta: 'Choose Business',
    features: [
      'Everything in Professional',
      'Attendance, PTO & coverage checks',
      'Executive Reports & margin analytics',
      'Priority onboarding & audit controls',
    ],
  },
]

export const comparisonRows: { category: string; feature: string; values: (boolean | string)[] }[] = [
  { category: 'Core', feature: 'Included team seats', values: ['2', '10', '25', '50'] },
  { category: 'Core', feature: 'Clients & CRM contacts', values: ['25', '500', 'Unlimited', 'Unlimited'] },
  { category: 'Core', feature: 'Projects & milestones', values: ['3 active', 'Unlimited', 'Unlimited', 'Unlimited'] },
  { category: 'Core', feature: 'Tasks (List, Kanban, Calendar)', values: [true, true, true, true] },
  { category: 'Finance', feature: 'Multi-currency invoicing', values: ['USD only', 'USD, EUR', 'USD, EUR, GBP', 'All major'] },
  { category: 'Finance', feature: 'Automated overdue reminders', values: [false, true, true, true] },
  { category: 'Operations', feature: 'Smart Action Center', values: [false, false, true, true] },
  { category: 'Operations', feature: 'Attendance & Leave approvals', values: [false, false, false, true] },
  { category: 'Analytics', feature: 'Executive Reports & CSV export', values: [false, 'Basic', true, true] },
  { category: 'Support', feature: 'Priority onboarding & role controls', values: [false, false, true, true] },
]

export function getPlan(id: string | null | undefined): PlanInfo {
  return plans.find((p) => p.id === id) ?? plans[3]
}
