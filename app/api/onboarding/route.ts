import { z } from 'zod'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const TEAM_SIZES = ['1-5', '6-20', '21-50', '51-200', '200+'] as const

const onboardingSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters.').max(120),
  industry: z.string().trim().min(2, 'Select or enter an industry.').max(80),
  teamSize: z.enum(TEAM_SIZES),
  currency: z.string().trim().length(3),
  timezone: z.string().trim().min(1).max(64),
})

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const parsed = onboardingSchema.parse(await request.json())

    const workspace = await WorkspaceModel.findById(ctx.workspace._id)
    if (!workspace) throw new ApiError('Workspace not found.', 404)

    workspace.name = parsed.name
    workspace.industry = parsed.industry
    workspace.teamSize = parsed.teamSize
    workspace.locale = { ...(workspace.locale ?? {}), currency: parsed.currency.toUpperCase(), timezone: parsed.timezone }
    workspace.onboardingCompleted = true
    await workspace.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'completed workspace setup',
      target: parsed.name,
      type: 'team',
    })

    return ok({ onboardingCompleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
