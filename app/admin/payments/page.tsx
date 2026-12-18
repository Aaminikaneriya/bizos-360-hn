import type { Metadata } from 'next'
import { AdminPaymentsView } from '@/components/admin/admin-payments-view'

export const metadata: Metadata = {
  title: 'Payments — BizOS 360 Super Admin',
}

export default function AdminPaymentsPage() {
  return <AdminPaymentsView />
}
