import type { Metadata } from 'next'
import { AdminWorkspacesView } from '@/components/admin/admin-workspaces-view'

export const metadata: Metadata = {
  title: 'Workspaces — BizOS 360 Super Admin',
}

export default function AdminWorkspacesPage() {
  return <AdminWorkspacesView />
}
