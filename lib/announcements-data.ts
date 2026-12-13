export const announcementCategories = ['Company', 'Operations', 'Policy', 'Client Win'] as const
export type AnnouncementCategory = (typeof announcementCategories)[number]

export type Announcement = {
  id: string
  title: string
  body: string
  category: AnnouncementCategory
  authorId: string
  publishedAt: string
  audience: string
  pinned: boolean
  unread: boolean
  acks: number
  acked: boolean
}

export const initialAnnouncements: Announcement[] = [
  {
    id: 'ann-1',
    title: 'Year-end holiday schedule & client coverage roster',
    body: 'Global offices observe Dec 25–26 and Jan 1. Project leads with active milestones between Dec 21 and Jan 2 should confirm backup coverage in Attendance & Leave by Friday.',
    category: 'Company',
    authorId: 'ao',
    publishedAt: '2026-12-10',
    audience: 'All team',
    pinned: true,
    unread: true,
    acks: 28,
    acked: false,
  },
  {
    id: 'ann-2',
    title: 'Welcome Solenne Hotels Group to our 2027 portfolio',
    body: 'Huge congratulations to Priya, Claire and Amara on closing the 18-property Solenne Booking Engine engagement ($168k). Discovery kickoff starts Jan 11.',
    category: 'Client Win',
    authorId: 'pk',
    publishedAt: '2026-12-09',
    audience: 'All team',
    pinned: true,
    unread: true,
    acks: 34,
    acked: true,
  },
  {
    id: 'ann-3',
    title: 'Q4 billing close & time-tracking cutoff — Dec 18',
    body: 'Please log all billable project hours and reimbursable expenses before 17:00 GMT on Dec 18 so Finance can finalize Q4 client invoices prior to the holidays.',
    category: 'Operations',
    authorId: 'ao',
    publishedAt: '2026-12-07',
    audience: 'Delivery & Finance',
    pinned: false,
    unread: false,
    acks: 19,
    acked: true,
  },
  {
    id: 'ann-4',
    title: 'Updated WCAG 2.2 AA accessibility sign-off checklist',
    body: 'Maya and Dario have published our standardized accessibility audit template following the Patient Portal 2.0 review. All client web deliverables must pass this gate before UAT.',
    category: 'Policy',
    authorId: 'mb',
    publishedAt: '2026-12-04',
    audience: 'Design, Engineering & QA',
    pinned: false,
    unread: false,
    acks: 15,
    acked: false,
  },
  {
    id: 'ann-5',
    title: 'January resource capacity planning opens Monday',
    body: 'Department leads should review Q1 utilization targets in the Team module and flag any bandwidth bottlenecks before Monday’s leadership sync.',
    category: 'Operations',
    authorId: 'tn',
    publishedAt: '2026-12-01',
    audience: 'Department Leads',
    pinned: false,
    unread: false,
    acks: 12,
    acked: false,
  },
]
