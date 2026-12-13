import type { Metadata } from 'next'
import { PricingWorkspace } from '@/components/pricing/pricing-workspace'

export const metadata: Metadata = {
  title: 'Pricing · BizOS 360',
  description: 'Compare Starter, Professional, Business and Enterprise plans for BizOS 360.',
}

export default function PricingPage() {
  return <PricingWorkspace />
}
