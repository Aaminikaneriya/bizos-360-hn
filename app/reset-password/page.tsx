import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'

export const metadata: Metadata = {
  title: 'Set New Password · BizOS 360',
  description: 'Set a new password for your BizOS 360 account.',
}

export default function ResetPasswordPage() {
  return (
    <AuthShell active="reset">
      <ResetPasswordForm />
    </AuthShell>
  )
}
