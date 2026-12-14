import { MembershipModel } from '@/lib/models/membership'
import { WorkspaceModel } from '@/lib/models/workspace'
import { handleApiError, ok } from '@/lib/server/api-response'
import { getOptionalAuthContext } from '@/lib/server/auth'

export async function GET() {
  try {
    const ctx = await getOptionalAuthContext()
    if (!ctx) {
      return ok({ authenticated: false, user: null, workspace: null, membership: null, subscription: null, workspaces: [] })
    }

    const memberships = await MembershipModel.find({ userId: ctx.user._id }).lean()
    const workspaceIds = memberships.map((m) => m.workspaceId)
    const workspaces = await WorkspaceModel.find({ _id: { $in: workspaceIds } })
      .select('name slug')
      .lean()

    return ok({
      authenticated: true,
      user: {
        id: ctx.user._id.toString(),
        name: ctx.user.name,
        email: ctx.user.email,
        emailVerified: ctx.user.emailVerified,
        initials: ctx.user.avatarInitials,
        phone: ctx.user.phone,
        location: ctx.user.location,
        timezone: ctx.user.timezone,
        twoFactorEnabled: ctx.user.twoFactorEnabled,
      },
      workspace: {
        id: ctx.workspace._id.toString(),
        name: ctx.workspace.name,
        slug: ctx.workspace.slug,
        legalName: ctx.workspace.legalName,
        taxId: ctx.workspace.taxId,
        billingEmail: ctx.workspace.billingEmail,
        address: ctx.workspace.address,
        logoUrl: ctx.workspace.logoUrl,
        defaultInviteRole: ctx.workspace.defaultInviteRole,
        locale: ctx.workspace.locale,
        appearance: ctx.workspace.appearance,
        notifications: ctx.workspace.notifications,
        industry: ctx.workspace.industry,
        teamSize: ctx.workspace.teamSize,
        onboardingCompleted: ctx.workspace.onboardingCompleted !== false,
      },
      membership: {
        id: ctx.membership._id.toString(),
        role: ctx.membership.role,
        jobTitle: ctx.membership.jobTitle,
        department: ctx.membership.department,
        initials: ctx.membership.initials,
      },
      subscription: ctx.subscription
        ? {
            planId: ctx.subscription.planId,
            billingCycle: ctx.subscription.billingCycle,
            status: ctx.subscription.status,
            seatLimit: ctx.subscription.seatLimit,
          }
        : null,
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
