import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { makeInitials, requireAuth } from '@/lib/server/auth'

const patchSettingsSchema = z.object({
  section: z.enum(['workspace', 'profile', 'roles', 'notifications', 'localization', 'appearance', 'security']),
  workspace: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      legalName: z.string().trim().max(140).optional(),
      taxId: z.string().trim().max(60).optional(),
      billingEmail: z.string().trim().email().toLowerCase().optional(),
      address: z.string().trim().max(240).optional(),
      logoUrl: z.string().trim().max(300).optional(),
    })
    .optional(),
  profile: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      jobTitle: z.string().trim().max(100).optional(),
      phone: z.string().trim().max(40).optional(),
      location: z.string().trim().max(100).optional(),
      avatarUrl: z.string().trim().max(300).optional(),
    })
    .optional(),
  defaultInviteRole: z.enum(['Admin', 'Manager', 'Employee']).optional(),
  notifications: z
    .object({
      overdueInvoices: z.boolean(),
      riskMilestones: z.boolean(),
      leaveApprovals: z.boolean(),
      clientRenewals: z.boolean(),
      weeklyDigest: z.boolean(),
    })
    .optional(),
  locale: z
    .object({
      currency: z.string(),
      language: z.string(),
      timezone: z.string(),
      dateFormat: z.string(),
      weekStart: z.string(),
    })
    .optional(),
  appearance: z
    .object({
      density: z.enum(['comfortable', 'compact']),
      showBadges: z.boolean(),
      subtleMotion: z.boolean(),
    })
    .optional(),
  twoFactorEnabled: z.boolean().optional(),
})

export async function GET() {
  try {
    const ctx = await requireAuth()
    const members = await MembershipModel.find({ workspaceId: ctx.workspace._id }).select('role').lean()
    const roleCounts = {
      Owner: members.filter((m) => m.role === 'Owner').length,
      Admin: members.filter((m) => m.role === 'Admin').length,
      Manager: members.filter((m) => m.role === 'Manager').length,
      Employee: members.filter((m) => m.role === 'Employee').length,
    }
    return ok({
      user: {
        name: ctx.user.name,
        email: ctx.user.email,
        initials: ctx.user.avatarInitials,
        phone: ctx.user.phone,
        location: ctx.user.location,
        avatarUrl: ctx.user.avatarUrl,
        twoFactorEnabled: ctx.user.twoFactorEnabled,
      },
      membership: {
        role: ctx.membership.role,
        jobTitle: ctx.membership.jobTitle,
      },
      workspace: {
        id: ctx.workspace._id.toString(),
        name: ctx.workspace.name,
        legalName: ctx.workspace.legalName,
        taxId: ctx.workspace.taxId,
        billingEmail: ctx.workspace.billingEmail,
        address: ctx.workspace.address,
        logoUrl: ctx.workspace.logoUrl,
        defaultInviteRole: ctx.workspace.defaultInviteRole,
        locale: ctx.workspace.locale,
        appearance: ctx.workspace.appearance,
        notifications: ctx.workspace.notifications,
      },
      subscription: ctx.subscription
        ? {
            planId: ctx.subscription.planId,
            billingCycle: ctx.subscription.billingCycle,
            status: ctx.subscription.status,
            seatLimit: ctx.subscription.seatLimit,
          }
        : null,
      seatUsage: members.length,
      roleCounts,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAuth()
    const parsed = patchSettingsSchema.parse(await request.json())

    const isAdmin = ['Owner', 'Admin'].includes(ctx.membership.role)

    if (['workspace', 'roles', 'localization', 'notifications'].includes(parsed.section) && !isAdmin) {
      throw new ApiError('Only Workspace Owners or Admins can modify workspace settings.', 403)
    }

    if (parsed.section === 'profile' && parsed.profile) {
      const user = await UserModel.findById(ctx.user._id)
      if (!user) throw new ApiError('User not found.', 404)
      if (parsed.profile.name) {
        user.name = parsed.profile.name
        user.avatarInitials = makeInitials(parsed.profile.name)
      }
      if (parsed.profile.phone !== undefined) user.phone = parsed.profile.phone
      if (parsed.profile.location !== undefined) user.location = parsed.profile.location
      if (parsed.profile.avatarUrl !== undefined) user.avatarUrl = parsed.profile.avatarUrl
      await user.save()

      await MembershipModel.updateOne(
        { _id: ctx.membership._id },
        {
          $set: {
            ...(parsed.profile.name ? { name: parsed.profile.name, initials: makeInitials(parsed.profile.name) } : {}),
            ...(parsed.profile.jobTitle !== undefined ? { jobTitle: parsed.profile.jobTitle } : {}),
            ...(parsed.profile.phone !== undefined ? { phone: parsed.profile.phone } : {}),
            ...(parsed.profile.location !== undefined ? { location: parsed.profile.location } : {}),
          },
        },
      )
    } else if (parsed.section === 'security' && parsed.twoFactorEnabled !== undefined) {
      await UserModel.updateOne({ _id: ctx.user._id }, { $set: { twoFactorEnabled: parsed.twoFactorEnabled } })
      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: parsed.twoFactorEnabled ? 'enabled 2FA preference' : 'disabled 2FA preference',
        target: ctx.user.email,
        type: 'security',
      })
    } else {
      const ws = await WorkspaceModel.findById(ctx.workspace._id)
      if (!ws) throw new ApiError('Workspace not found.', 404)
      if (parsed.workspace) {
        if (parsed.workspace.name !== undefined) ws.name = parsed.workspace.name
        if (parsed.workspace.legalName !== undefined) ws.legalName = parsed.workspace.legalName
        if (parsed.workspace.taxId !== undefined) ws.taxId = parsed.workspace.taxId
        if (parsed.workspace.billingEmail !== undefined) ws.billingEmail = parsed.workspace.billingEmail
        if (parsed.workspace.address !== undefined) ws.address = parsed.workspace.address
        if (parsed.workspace.logoUrl !== undefined) ws.logoUrl = parsed.workspace.logoUrl
      }
      if (parsed.defaultInviteRole) ws.defaultInviteRole = parsed.defaultInviteRole
      if (parsed.notifications) ws.notifications = parsed.notifications
      if (parsed.locale) ws.locale = parsed.locale
      if (parsed.appearance) ws.appearance = parsed.appearance
      await ws.save()

      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: `updated workspace ${parsed.section}`,
        target: ws.name,
        type: 'security',
      })
    }

    return ok({ saved: true })
  } catch (err) {
    return handleApiError(err)
  }
}
