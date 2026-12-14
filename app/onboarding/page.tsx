import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { OnboardingForm } from '@/components/auth/onboarding-form'

export const metadata: Metadata = {
  title: 'Set up your workspace · BizOS 360',
  description: 'Tell BizOS 360 about your business to finish setting up your workspace.',
}

export default function OnboardingPage() {
  return (
    <AuthShell active="onboarding">
      <OnboardingForm />
    </AuthShell>
  )
}
