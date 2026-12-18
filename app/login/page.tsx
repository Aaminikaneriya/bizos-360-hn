import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = {
  title: 'Sign in · BizOS 360',
  description: 'Sign in to your BizOS 360 workspace.',
}

export default function LoginPage() {
  return (
    <AuthShell active="login">
      <LoginForm />
    </AuthShell>
  )
}
