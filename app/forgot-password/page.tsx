import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'

export const metadata: Metadata = {
  title: 'Reset Password · BizOS 360',
  description: 'Reset your BizOS 360 workspace password.',
}

export default function ForgotPasswordPage() {
  return (
    <AuthShell active="forgot">
      <ForgotPasswordForm />
    </AuthShell>
  )
}
