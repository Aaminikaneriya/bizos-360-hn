import Stripe from 'stripe'
import { z } from 'zod'
import { SubscriptionModel } from '@/lib/models/subscription'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification, getWorkspaceUserIdsByRoles } from '@/lib/server/notifications'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const checkoutSchema = z.object({
  planId: z.enum(['free', 'starter', 'professional', 'business']),
  billingCycle: z.enum(['monthly', 'yearly']).default('yearly'),
  billingEmail: z.string().trim().email().optional(),
  workspaceName: z.string().trim().min(2).max(120).optional(),
})

const PLAN_PRICES_CENTS: Record<'starter' | 'professional' | 'business', { monthly: number; yearly: number; seats: number }> = {
  starter: { monthly: 2900, yearly: 2300 * 12, seats: 10 },
  professional: { monthly: 7900, yearly: 6300 * 12, seats: 25 },
  business: { monthly: 14900, yearly: 11900 * 12, seats: 50 },
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const parsed = checkoutSchema.parse(await request.json())

    if (parsed.workspaceName || parsed.billingEmail) {
      await WorkspaceModel.updateOne(
        { _id: ctx.workspace._id },
        {
          $set: {
            ...(parsed.workspaceName ? { name: parsed.workspaceName } : {}),
            ...(parsed.billingEmail ? { billingEmail: parsed.billingEmail } : {}),
          },
        },
      )
    }

    if (parsed.planId === 'free') {
      const sub = await SubscriptionModel.findOneAndUpdate(
        { workspaceId: ctx.workspace._id },
        {
          $set: {
            planId: 'free',
            billingCycle: 'monthly',
            status: 'active',
            seatLimit: 2,
          },
        },
        { upsert: true, new: true },
      )

      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: 'switched subscription to',
        target: 'Free plan',
        type: 'billing',
      })

      const billingAdmins = await getWorkspaceUserIdsByRoles(ctx.workspace._id, ['Owner', 'Admin'])
      void dispatchNotification({
        workspaceId: ctx.workspace._id,
        recipientUserIds: billingAdmins,
        title: 'Subscription Updated: Free Plan',
        detail: `${ctx.user.name} switched the workspace subscription to the Free plan.`,
        href: '/settings',
        category: 'billing',
        priority: 'normal',
        eventType: 'subscription_changed',
        sendEmail: true,
      })

      return ok({
        mode: 'free_activated',
        subscription: {
          planId: sub.planId,
          billingCycle: sub.billingCycle,
          status: sub.status,
          seatLimit: sub.seatLimit,
        },
      })
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim()
    if (!stripeKey) {
      throw new ApiError(
        'Stripe test-mode credentials (STRIPE_SECRET_KEY) are not configured. Paid plan upgrades require verified Stripe Checkout & webhook confirmation.',
        503,
      )
    }

    const stripe = new Stripe(stripeKey)
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const planMeta = PLAN_PRICES_CENTS[parsed.planId]
    const envPriceKey = `STRIPE_PRICE_${parsed.planId.toUpperCase()}_${parsed.billingCycle.toUpperCase()}`
    const configuredPriceId = process.env[envPriceKey]?.trim()

    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = configuredPriceId
      ? { price: configuredPriceId, quantity: 1 }
      : {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `BizOS 360 ${parsed.planId.charAt(0).toUpperCase() + parsed.planId.slice(1)} (${parsed.billingCycle})`,
            },
            unit_amount: parsed.billingCycle === 'yearly' ? planMeta.yearly : planMeta.monthly,
            recurring: {
              interval: parsed.billingCycle === 'yearly' ? 'year' : 'month',
            },
          },
          quantity: 1,
        }

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: parsed.billingEmail || ctx.workspace.billingEmail || ctx.user.email,
      line_items: [lineItem],
      success_url: `${appUrl}/checkout/success?plan=${parsed.planId}&billing=${parsed.billingCycle}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/checkout?plan=${parsed.planId}&billing=${parsed.billingCycle}&canceled=1`,
      metadata: {
        workspaceId: ctx.workspace._id.toString(),
        planId: parsed.planId,
        billingCycle: parsed.billingCycle,
        seatLimit: String(planMeta.seats),
      },
    })

    await SubscriptionModel.findOneAndUpdate(
      { workspaceId: ctx.workspace._id },
      {
        $set: {
          stripeCheckoutSessionId: session.id,
        },
      },
      { upsert: true },
    )

    return ok({
      mode: 'stripe_checkout',
      checkoutUrl: session.url,
      sessionId: session.id,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
