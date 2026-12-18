import type { Metadata } from 'next'
import { AdminLogsView } from '@/components/admin/admin-logs-view'

export const metadata: Metadata = {
  title: 'Activity Logs — BizOS 360 Super Admin',
}

export default function AdminLogsPage() {
  return <AdminLogsView />
}
