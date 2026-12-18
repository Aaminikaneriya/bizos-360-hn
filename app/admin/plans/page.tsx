import type { Metadata } from 'next'
import { AdminPlansView } from '@/components/admin/admin-plans-view'

export const metadata: Metadata = {
  title: 'Plans & Subscriptions — BizOS 360 Super Admin',
}

export default function AdminPlansPage() {
  return <AdminPlansView />
}
