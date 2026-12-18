import type { Metadata } from 'next'
import { LandingPage } from '@/components/landing/landing-page'

export const metadata: Metadata = {
  title: 'BizOS 360 — Complete Business Operating System',
  description: 'Unite clients, projects, tasks, team capacity, multi-currency invoices and analytics in one calm SaaS platform.',
}

export default function HomePage() {
  return <LandingPage />
}
