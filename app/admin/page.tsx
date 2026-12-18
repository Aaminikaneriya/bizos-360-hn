import type { Metadata } from 'next'
import { AdminLoginForm } from '@/components/admin/admin-login-form'

export const metadata: Metadata = {
  title: 'Super Admin Sign In — BizOS 360',
  description: 'Private Super Admin console entry for BizOS 360.',
}

export default function AdminLoginPage() {
  return <AdminLoginForm />
}
