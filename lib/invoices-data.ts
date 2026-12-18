export const invoiceStatuses = ['paid', 'pending', 'overdue', 'draft'] as const
export type InvoiceStatus = (typeof invoiceStatuses)[number]

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  paid: 'Paid',
  pending: 'Pending',
  overdue: 'Overdue',
  draft: 'Draft',
}

export const currencies = ['USD', 'EUR', 'GBP'] as const
export type CurrencyCode = (typeof currencies)[number]

export type InvoiceLineItem = {
  id: string
  description: string
  quantity: number
  unitPrice: number
}

export type PaymentEvent = {
  id: string
  label: string
  date: string
  method?: string
}

export type InvoiceRecord = {
  id: string
  number: string
  clientCompany: string
  clientContact: string
  clientEmail: string
  project: string
  issueDate: string
  dueDate: string
  paidDate?: string
  status: InvoiceStatus
  currency: CurrencyCode
  taxRate: number
  items: InvoiceLineItem[]
  notes: string
  events: PaymentEvent[]
  reminderSentAt?: string
}

export const initialInvoices: InvoiceRecord[] = [
  {
    id: 'inv-2418',
    number: 'INV-2418',
    clientCompany: 'Brightwater Health',
    clientContact: 'Naledi Dube',
    clientEmail: 'naledi.dube@brightwater.health',
    project: 'Patient Portal 2.0',
    issueDate: '2026-11-26',
    dueDate: '2026-12-11',
    paidDate: '2026-12-11',
    status: 'paid',
    currency: 'USD',
    taxRate: 0,
    items: [
      { id: 'li-1', description: 'Sprint 6 — Clinical booking & messaging QA', quantity: 1, unitPrice: 12400 },
      { id: 'li-2', description: 'WCAG 2.2 AA accessibility remediation', quantity: 1, unitPrice: 6000 },
    ],
    notes: 'Settled via ACH transfer. Thank you for your prompt payment.',
    events: [
      { id: 'ev-1', label: 'Payment received ($18,400)', date: '2026-12-11', method: 'ACH Wire' },
      { id: 'ev-2', label: 'Invoice sent to Brightwater AP', date: '2026-11-26' },
    ],
  },
  {
    id: 'inv-2417',
    number: 'INV-2417',
    clientCompany: 'Solenne Hotels Group',
    clientContact: 'Elise Moreau',
    clientEmail: 'elise@solennehotels.com',
    project: 'Solenne Booking Engine',
    issueDate: '2026-12-09',
    dueDate: '2026-12-23',
    status: 'pending',
    currency: 'USD',
    taxRate: 0,
    items: [
      { id: 'li-3', description: 'Discovery & rate-engine architecture deposit (30%)', quantity: 1, unitPrice: 18500 },
      { id: 'li-4', description: 'Guest analytics instrumentation setup', quantity: 1, unitPrice: 6250 },
    ],
    notes: 'Net 14 terms upon SOW signature.',
    events: [{ id: 'ev-3', label: 'Invoice issued upon SOW kickoff', date: '2026-12-09' }],
  },
  {
    id: 'inv-2409',
    number: 'INV-2409',
    clientCompany: 'Halden Logistics',
    clientContact: 'Marcus Halden',
    clientEmail: 'm.halden@haldenlogistics.com',
    project: 'ERP Data Migration',
    issueDate: '2026-11-10',
    dueDate: '2026-11-24',
    status: 'overdue',
    currency: 'USD',
    taxRate: 0,
    items: [
      { id: 'li-5', description: 'Legacy AS/400 schema mapping — Phase 1', quantity: 1, unitPrice: 14800 },
      { id: 'li-6', description: 'Staging ETL cluster provisioning', quantity: 1, unitPrice: 6500 },
    ],
    notes: '17 days past due. Copy AP lead Dana Wu on follow-up.',
    events: [
      { id: 'ev-4', label: 'Automated reminder dispatched', date: '2026-12-02' },
      { id: 'ev-5', label: 'Invoice issued (Net 14)', date: '2026-11-10' },
    ],
  },
  {
    id: 'inv-2405',
    number: 'INV-2405',
    clientCompany: 'Merrow Labs',
    clientContact: 'Owen Tran',
    clientEmail: 'owen@merrowlabs.io',
    project: 'Retail Analytics Suite',
    issueDate: '2026-11-07',
    dueDate: '2026-11-21',
    status: 'overdue',
    currency: 'USD',
    taxRate: 0,
    items: [
      { id: 'li-7', description: 'Store-level telemetry pipeline milestone', quantity: 1, unitPrice: 9200 },
      { id: 'li-8', description: 'Executive dashboard UI implementation', quantity: 1, unitPrice: 3680 },
    ],
    notes: '20 days past due. Procurement batch runs Fridays.',
    events: [{ id: 'ev-6', label: 'Invoice issued (Net 14)', date: '2026-11-07' }],
  },
  {
    id: 'inv-2401',
    number: 'INV-2401',
    clientCompany: 'Quill & Co',
    clientContact: 'Hannah Becker',
    clientEmail: 'hannah@quillandco.design',
    project: 'White-label Client Portal',
    issueDate: '2026-11-13',
    dueDate: '2026-11-27',
    status: 'overdue',
    currency: 'USD',
    taxRate: 0,
    items: [{ id: 'li-9', description: 'Monthly white-label retainer & SLA support', quantity: 1, unitPrice: 8000 }],
    notes: '14 days past due — SEPA transfer typically clears in 2 business days.',
    events: [{ id: 'ev-7', label: 'Invoice issued', date: '2026-11-13' }],
  },
  {
    id: 'inv-2416',
    number: 'INV-2416',
    clientCompany: 'Atlas Freight',
    clientContact: 'Ravi Menon',
    clientEmail: 'ravi.menon@atlasfreight.com',
    project: 'Atlas Rebrand',
    issueDate: '2026-12-04',
    dueDate: '2026-12-19',
    status: 'pending',
    currency: 'USD',
    taxRate: 0,
    items: [
      { id: 'li-10', description: 'Fleet livery & packaging design system', quantity: 1, unitPrice: 28500 },
      { id: 'li-11', description: 'Wayfinding icon library (48 assets)', quantity: 1, unitPrice: 7200 },
    ],
    notes: 'Milestone 2 delivery accepted.',
    events: [{ id: 'ev-8', label: 'Invoice sent to Atlas AP', date: '2026-12-04' }],
  },
  {
    id: 'inv-2414',
    number: 'INV-2414',
    clientCompany: 'Nordvik Energy',
    clientContact: 'Sofia Lindqvist',
    clientEmail: 'sofia.lindqvist@nordvik.se',
    project: 'ESG Discovery Workshop',
    issueDate: '2026-12-01',
    dueDate: '2026-12-15',
    status: 'pending',
    currency: 'EUR',
    taxRate: 0,
    items: [{ id: 'li-12', description: 'Executive ESG telemetry scoping sprint', quantity: 1, unitPrice: 14500 }],
    notes: 'International wire — IBAN details included on PDF.',
    events: [{ id: 'ev-9', label: 'Invoice sent in EUR', date: '2026-12-01' }],
  },
  {
    id: 'inv-2412',
    number: 'INV-2412',
    clientCompany: 'Lumen Studio',
    clientContact: 'Tomás Silva',
    clientEmail: 'tomas@lumenstudio.pt',
    project: '6-Month Engagement Deposit',
    issueDate: '2026-11-28',
    dueDate: '2026-12-06',
    paidDate: '2026-12-05',
    status: 'paid',
    currency: 'EUR',
    taxRate: 0,
    items: [{ id: 'li-13', description: 'Retainer onboarding & discovery allocation', quantity: 1, unitPrice: 11000 }],
    notes: 'Cleared via Wise Business.',
    events: [
      { id: 'ev-10', label: 'Payment received (€11,000)', date: '2026-12-05', method: 'Wise Transfer' },
      { id: 'ev-11', label: 'Invoice issued', date: '2026-11-28' },
    ],
  },
  {
    id: 'inv-2419',
    number: 'INV-2419',
    clientCompany: 'Brightwater Health',
    clientContact: 'Naledi Dube',
    clientEmail: 'naledi.dube@brightwater.health',
    project: '2027 Retainer Renewal',
    issueDate: '2026-12-11',
    dueDate: '2027-01-10',
    status: 'draft',
    currency: 'USD',
    taxRate: 0,
    items: [{ id: 'li-14', description: 'Q1 2027 Managed Product Retainer', quantity: 1, unitPrice: 24000 }],
    notes: 'Pending renewal proposal sign-off before sending.',
    events: [{ id: 'ev-12', label: 'Draft created by Amara Okafor', date: '2026-12-11' }],
  },
]

export function invoiceSubtotal(inv: Pick<InvoiceRecord, 'items'>) {
  return inv.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
}

export function invoiceTotal(inv: Pick<InvoiceRecord, 'items' | 'taxRate'>) {
  const sub = invoiceSubtotal(inv)
  return Math.round(sub * (1 + inv.taxRate / 100))
}

export function formatMoney(amount: number, currency: CurrencyCode = 'USD', compact = false) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: compact ? 1 : 0,
    notation: compact ? 'compact' : 'standard',
  }).format(amount)
}
