import type { Metadata } from 'next'
import { ActivityTimeline } from '@/components/dashboard/activity-timeline'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { InvoiceSummary } from '@/components/dashboard/invoice-summary'
import { KpiCard } from '@/components/dashboard/kpi-card'
import { ProjectProgress } from '@/components/dashboard/project-progress'
import { RevenueChart } from '@/components/dashboard/revenue-chart'
import { SmartActionCenter } from '@/components/dashboard/smart-action-center'
import { UpcomingDeadlines } from '@/components/dashboard/upcoming-deadlines'
import { WelcomeHeader } from '@/components/dashboard/welcome-header'
import { kpis } from '@/lib/dashboard-data'

export const metadata: Metadata = {
  title: 'Overview · BizOS 360',
  description: 'Executive overview across clients, projects, tasks, revenue and smart action signals.',
}

export default function OverviewPage() {
  const now = new Date()

  return (
    <DashboardShell>
      <WelcomeHeader now={now} />

      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, i) => (
          <KpiCard key={kpi.id} kpi={kpi} delay={60 + i * 50} />
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <RevenueChart className="xl:col-span-2" />
        <SmartActionCenter />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ProjectProgress className="xl:col-span-2" />
        <InvoiceSummary />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <ActivityTimeline className="xl:col-span-2" />
        <UpcomingDeadlines />
      </div>
    </DashboardShell>
  )
}
