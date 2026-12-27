import Stripe from 'stripe'
import { connectToDatabase } from '@/lib/db/mongoose'
import { PlatformPaymentModel } from '@/lib/models/platform-payment'
import { SubscriptionModel } from '@/lib/models/subscription'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logActivity } from '@/lib/server/activity'
import { fail, ok } from '@/lib/server/api-response'

const SEAT_LIMITS: Record<string, number> = {
  free: 2,
  starter: 10,
  professional: 25,
  business: 50,
}

export async function POST(request: Request) {
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim()
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim()

  if (!stripeKey || !webhookSecret) {
    return fail('Stripe webhook secret is not configured.', 503)
  }

  const signature = request.headers.get('stripe-signature')
  if (!signature) {
    return fail('Missing stripe-signature header.', 400)
  }

  const rawBody = await request.text()
  const stripe = new Stripe(stripeKey)

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid Stripe webhook signature.'
    return fail(msg, 400)
  }

  await connectToDatabase()

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const workspaceId = session.metadata?.workspaceId
    const planId = session.metadata?.planId || 'starter'
    const billingCycle = session.metadata?.billingCycle === 'monthly' ? 'monthly' : 'yearly'

    if (workspaceId) {
      const existing = await SubscriptionModel.findOne({ workspaceId })
      if (existing?.lastWebhookEventId === event.id) {
        return ok({ received: true, duplicate: true })
      }

      await SubscriptionModel.findOneAndUpdate(
        { workspaceId },
        {
          $set: {
            planId,
            billingCycle,
            status: 'active',
            seatLimit: SEAT_LIMITS[planId] ?? 10,
            stripeCustomerId: typeof session.customer === 'string' ? session.customer : '',
            stripeSubscriptionId: typeof session.subscription === 'string' ? session.subscription : '',
            stripeCheckoutSessionId: session.id,
            lastWebhookEventId: event.id,
          },
        },
        { upsert: true },
      )

      const ws = await WorkspaceModel.findById(workspaceId).select('name').lean()
      await PlatformPaymentModel.create({
        workspaceId,
        workspaceName: ws?.name || 'Workspace',
        reference: session.payment_intent ? String(session.payment_intent) : session.id,
        customerEmail: session.customer_details?.email || session.customer_email || 'billing@workspace.local',
        planName: planId.charAt(0).toUpperCase() + planId.slice(1),
        amount: Math.round((session.amount_total || 0) / 100),
        currency: (String(session.currency || 'usd').toUpperCase() as 'USD' | 'EUR' | 'GBP'),
        status: 'succeeded',
        method: 'Stripe Checkout',
        paidAt: new Date().toISOString().slice(0, 10),
        invoiceNumber: typeof session.invoice === 'string' ? session.invoice : '',
        stripeEventId: event.id,
      })

      await logActivity({
        workspaceId,
        actorName: 'Stripe Billing',
        actorInitials: 'SB',
        action: 'confirmed subscription upgrade to',
        target: `${planId} (${billingCycle})`,
        type: 'billing',
      })
    }
  } else if (event.type === 'customer.subscription.deleted') {
    const subObj = event.data.object as Stripe.Subscription
    await SubscriptionModel.updateOne(
      { stripeSubscriptionId: subObj.id },
      { $set: { status: 'canceled', planId: 'free', seatLimit: 2, lastWebhookEventId: event.id } },
    )
  } else if (event.type === 'invoice.payment_failed') {
    const invObj = event.data.object as Stripe.Invoice
    const customerId = typeof invObj.customer === 'string' ? invObj.customer : ''
    if (customerId) {
      await SubscriptionModel.updateOne(
        { stripeCustomerId: customerId },
        { $set: { status: 'past_due', lastWebhookEventId: event.id } },
      )
    }
  }

  return ok({ received: true })
}
