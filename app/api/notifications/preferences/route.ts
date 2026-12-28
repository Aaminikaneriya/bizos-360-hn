import { z } from 'zod'
import { UserModel } from '@/lib/models/user'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { normalizePreferences } from '@/lib/server/notifications'

const preferencesSchema = z.object({
  emailEnabled: z.boolean().optional(),
  inAppEnabled: z.boolean().optional(),
  categories: z
    .object({
      task: z.boolean().optional(),
      project: z.boolean().optional(),
      crm: z.boolean().optional(),
      hr: z.boolean().optional(),
      attendance: z.boolean().optional(),
      finance: z.boolean().optional(),
      payroll: z.boolean().optional(),
      billing: z.boolean().optional(),
      announcement: z.boolean().optional(),
      system: z.boolean().optional(),
    })
    .optional(),
})

export async function GET() {
  try {
    const ctx = await requireAuth()
    const user = await UserModel.findById(ctx.user._id).select('notificationPreferences').lean()
    const prefs = normalizePreferences(
      (user as { notificationPreferences?: Parameters<typeof normalizePreferences>[0] } | null)
        ?.notificationPreferences,
    )
    return ok({ preferences: prefs })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAuth()
    const parsed = preferencesSchema.parse(await request.json())
    const current = await UserModel.findById(ctx.user._id).select('notificationPreferences').lean()
    const base = normalizePreferences(
      (current as { notificationPreferences?: Parameters<typeof normalizePreferences>[0] } | null)
        ?.notificationPreferences,
    )

    const next = {
      emailEnabled: parsed.emailEnabled ?? base.emailEnabled,
      inAppEnabled: parsed.inAppEnabled ?? base.inAppEnabled,
      categories: {
        ...base.categories,
        ...(parsed.categories ?? {}),
      },
    }

    await UserModel.updateOne(
      { _id: ctx.user._id },
      { $set: { notificationPreferences: next } },
    )

    return ok({ preferences: next })
  } catch (err) {
    return handleApiError(err)
  }
}
