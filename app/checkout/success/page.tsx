import type { Metadata } from 'next'
import { CheckoutSuccessView } from '@/components/pricing/checkout-success'

export const metadata: Metadata = {
  title: 'Subscription Activated · BizOS 360',
  description: 'Your BizOS 360 demo subscription is active.',
}

export default function CheckoutSuccessPage() {
  return <CheckoutSuccessView />
}
