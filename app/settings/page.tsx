import type { Metadata } from 'next'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { SettingsWorkspace } from '@/components/settings/settings-workspace'

export const metadata: Metadata = {
  title: 'Settings · BizOS 360',
  description: 'Workspace profile, international currency & locale settings, notification rules and billing.',
}

export default function SettingsPage() {
  return (
    <DashboardShell>
      <SettingsWorkspace />
    </DashboardShell>
  )
}
