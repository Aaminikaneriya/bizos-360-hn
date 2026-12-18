import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { SignupForm } from '@/components/auth/signup-form'

export const metadata: Metadata = {
  title: 'Create Account · BizOS 360',
  description: 'Start your 14-day free trial of BizOS 360.',
}

export default function SignupPage() {
  return (
    <AuthShell active="signup">
      <SignupForm />
    </AuthShell>
  )
}
