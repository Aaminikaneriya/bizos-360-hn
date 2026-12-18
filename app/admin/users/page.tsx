import type { Metadata } from 'next'
import { AdminUsersView } from '@/components/admin/admin-users-view'

export const metadata: Metadata = {
  title: 'Users — BizOS 360 Super Admin',
}

export default function AdminUsersPage() {
  return <AdminUsersView />
}
