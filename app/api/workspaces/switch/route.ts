import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { SubscriptionModel } from '@/lib/models/subscription'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { attachSessionCookie, requireAuth, signSessionToken } from '@/lib/server/auth'

const switchSchema = z.object({
  workspaceId: z.string().min(1),
})

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const body = await request.json()
    const parsed = switchSchema.parse(body)

    const membership = await MembershipModel.findOne({
      workspaceId: parsed.workspaceId,
      userId: ctx.user._id,
    })
    if (!membership) {
      throw new ApiError('You do not belong to the requested workspace.', 403)
    }

    const workspace = await WorkspaceModel.findById(parsed.workspaceId)
    if (!workspace) {
      throw new ApiError('Workspace not found.', 404)
    }

    await UserModel.updateOne({ _id: ctx.user._id }, { $set: { activeWorkspaceId: workspace._id } })
    const subscription = await SubscriptionModel.findOne({ workspaceId: workspace._id })

    const token = await signSessionToken(
      { sub: ctx.user._id.toString(), workspaceId: workspace._id.toString(), rememberMe: true, sessionVersion: ctx.user.sessionVersion ?? 0 },
      true,
    )

    const response = ok({
      workspace: { id: workspace._id.toString(), name: workspace.name, slug: workspace.slug },
      membership: { id: membership._id.toString(), role: membership.role },
      subscription,
    })
    attachSessionCookie(response, token, true)
    return response
  } catch (err) {
    return handleApiError(err)
  }
}
