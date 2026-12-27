import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { SubscriptionModel } from '@/lib/models/subscription'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logActivity } from '@/lib/server/activity'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { attachSessionCookie, requireAuth, signSessionToken } from '@/lib/server/auth'

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters.').max(120),
})

function slugify(input: string) {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'workspace'
  )
}

export async function GET() {
  try {
    const ctx = await requireAuth()
    const memberships = await MembershipModel.find({ userId: ctx.user._id }).lean()
    const workspaceIds = memberships.map((m) => m.workspaceId)
    const workspaces = await WorkspaceModel.find({ _id: { $in: workspaceIds } })
      .select('name slug')
      .lean()

    return ok({
      activeWorkspaceId: ctx.workspace._id.toString(),
      workspaces: workspaces.map((w) => ({
        id: w._id.toString(),
        name: w.name,
        slug: w.slug,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const parsed = createWorkspaceSchema.parse(await request.json())

    const baseSlug = slugify(parsed.name)
    let slug = baseSlug
    let counter = 2
    while (await WorkspaceModel.exists({ slug })) {
      slug = `${baseSlug}-${counter++}`
    }

    const workspace = await WorkspaceModel.create({
      name: parsed.name,
      slug,
      ownerId: ctx.user._id,
      legalName: parsed.name,
      billingEmail: ctx.user.email,
    })

    await MembershipModel.create({
      workspaceId: workspace._id,
      userId: ctx.user._id,
      role: 'Owner',
      name: ctx.user.name,
      email: ctx.user.email,
      initials: ctx.user.avatarInitials,
      jobTitle: ctx.membership.jobTitle || 'Workspace Owner',
      department: 'Executive',
      status: 'Active',
    })

    await SubscriptionModel.create({
      workspaceId: workspace._id,
      planId: 'free',
      billingCycle: 'monthly',
      status: 'active',
      seatLimit: 2,
    })

    await UserModel.updateOne({ _id: ctx.user._id }, { $set: { activeWorkspaceId: workspace._id } })

    await logActivity({
      workspaceId: workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created workspace',
      target: workspace.name,
      type: 'security',
    })

    const token = await signSessionToken(
      {
        sub: ctx.user._id.toString(),
        workspaceId: workspace._id.toString(),
        rememberMe: true,
        emailVerified: true,
      },
      true,
    )

    const response = created({
      workspace: {
        id: workspace._id.toString(),
        name: workspace.name,
        slug: workspace.slug,
      },
    })
    attachSessionCookie(response, token, true)
    return response
  } catch (err) {
    return handleApiError(err)
  }
}
