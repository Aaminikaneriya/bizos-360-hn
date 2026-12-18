import { SubscriptionModel } from '@/lib/models/subscription'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

export async function GET() {
  try {
    const ctx = await requireAuth()
    const sub = await SubscriptionModel.findOne({ workspaceId: ctx.workspace._id }).lean()

    return ok({
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
      webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
      subscription: sub
        ? {
            planId: sub.planId,
            billingCycle: sub.billingCycle,
            status: sub.status,
            seatLimit: sub.seatLimit,
            currentPeriodEnd: sub.currentPeriodEnd || null,
          }
        : {
            planId: 'free',
            billingCycle: 'monthly',
            status: 'active',
            seatLimit: 2,
            currentPeriodEnd: null,
          },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
