import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { VerifyEmailForm } from '@/components/auth/verify-email-form'

export const metadata: Metadata = {
  title: 'Verify Email · BizOS 360',
  description: 'Verify your email address to activate your BizOS 360 workspace.',
}

export default function VerifyEmailPage() {
  return (
    <AuthShell active="verify">
      <VerifyEmailForm />
    </AuthShell>
  )
}
