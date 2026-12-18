import type { Metadata } from 'next'
import { AdminInquiriesView } from '@/components/admin/admin-inquiries-view'

export const metadata: Metadata = {
  title: 'Contact Inquiries — BizOS 360 Super Admin',
}

export default function AdminInquiriesPage() {
  return <AdminInquiriesView />
}
