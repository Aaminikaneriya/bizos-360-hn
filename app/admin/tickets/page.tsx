import type { Metadata } from 'next'
import { AdminTicketsView } from '@/components/admin/admin-tickets-view'

export const metadata: Metadata = {
  title: 'Support Tickets — BizOS 360 Super Admin',
}

export default function AdminTicketsPage() {
  return <AdminTicketsView />
}
