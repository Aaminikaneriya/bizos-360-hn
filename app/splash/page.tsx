import type { Metadata } from 'next'
import { SplashScreen } from '@/components/auth/splash-screen'

export const metadata: Metadata = {
  title: 'Welcome · BizOS 360',
  description: 'BizOS 360 — Your Complete Business Operating System.',
}

export default function SplashPage() {
  return <SplashScreen />
}
