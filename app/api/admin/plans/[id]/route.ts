import mongoose from 'mongoose'
import { z } from 'zod'
import { PlatformPlanModel } from '@/lib/models/platform-plan'
import { logAdminAction, requireAdminAuth } from '@/lib/server/admin-auth'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { getClientIp } from '@/lib/server/rate-limit'

const patchPlanSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().max(240).optional(),
  monthlyPriceUsd: z.number().min(0).optional(),
  yearlyPriceUsd: z.number().min(0).optional(),
  maxSeats: z.number().min(1).optional(),
  storageGb: z.number().min(1).optional(),
  active: z.boolean().optional(),
  features: z.array(z.string()).optional(),
  modules: z
    .object({
      crm: z.boolean(),
      projects: z.boolean(),
      tasks: z.boolean(),
      team: z.boolean(),
      invoices: z.boolean(),
      attendance: z.boolean(),
      reports: z.boolean(),
      announcements: z.boolean(),
    })
    .optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdminAuth()
    const { id } = await context.params
    if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid plan ID.', 400)

    const parsed = patchPlanSchema.parse(await request.json())
    const plan = await PlatformPlanModel.findById(id)
    if (!plan) throw new ApiError('Plan not found.', 404)

    if (parsed.name !== undefined) plan.name = parsed.name
    if (parsed.tagline !== undefined) plan.tagline = parsed.tagline
    if (parsed.monthlyPriceUsd !== undefined) plan.monthlyPriceUsd = parsed.monthlyPriceUsd
    if (parsed.yearlyPriceUsd !== undefined) plan.yearlyPriceUsd = parsed.yearlyPriceUsd
    if (parsed.maxSeats !== undefined) plan.maxSeats = parsed.maxSeats
    if (parsed.storageGb !== undefined) plan.storageGb = parsed.storageGb
    if (parsed.active !== undefined) plan.active = parsed.active
    if (parsed.features !== undefined) plan.features = parsed.features
    if (parsed.modules !== undefined) plan.modules = parsed.modules

    await plan.save()

    await logAdminAction({
      actor: admin.email,
      action: 'Updated subscription plan',
      target: plan.name,
      category: 'Plan',
      ipAddress: getClientIp(request),
    })

    return ok({
      plan: {
        id: plan._id.toString(),
        slug: plan.slug,
        name: plan.name,
        tagline: plan.tagline,
        monthlyPriceUsd: plan.monthlyPriceUsd,
        yearlyPriceUsd: plan.yearlyPriceUsd,
        maxSeats: plan.maxSeats,
        storageGb: plan.storageGb,
        active: plan.active,
        highlighted: Boolean(plan.highlighted),
        features: plan.features,
        modules: plan.modules,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
