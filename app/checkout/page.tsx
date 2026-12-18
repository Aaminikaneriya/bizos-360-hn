import type { Metadata } from 'next'
import { CheckoutWorkspace } from '@/components/pricing/checkout-workspace'

export const metadata: Metadata = {
  title: 'Demo Checkout · BizOS 360',
  description: 'Confirm your BizOS 360 subscription plan.',
}

export default function CheckoutPage() {
  return <CheckoutWorkspace />
}
