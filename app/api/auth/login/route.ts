import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { MembershipModel } from '@/lib/models/membership'
import { SubscriptionModel } from '@/lib/models/subscription'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logActivity } from '@/lib/server/activity'
import { ApiError, fail, handleApiError, ok } from '@/lib/server/api-response'
import { attachSessionCookie, signSessionToken, verifyPassword } from '@/lib/server/auth'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
  rememberMe: z.boolean().optional().default(true),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Too many login attempts. Retry in ${rl.retryAfterSeconds}s.`, 429)
    }

    const body = await request.json()
    const parsed = loginSchema.parse(body)

    await connectToDatabase()

    const user = await UserModel.findOne({ email: parsed.email }).select('+passwordHash')
    if (!user) {
      throw new ApiError('Invalid email or password.', 401)
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash)
    if (!valid) {
      throw new ApiError('Invalid email or password.', 401)
    }

    if (user.status && user.status !== 'active') {
      throw new ApiError(`Your account has been ${user.status}. Please contact support.`, 403)
    }

    if (!user.emailVerified) {
      throw new ApiError('Please verify your email address before signing in.', 403, {
        requiresVerification: true,
        email: user.email,
      })
    }

    await MembershipModel.updateMany(
      { email: user.email, $or: [{ userId: null }, { userId: { $exists: false } }] },
      { $set: { userId: user._id, status: 'Active' }, $unset: { inviteToken: '' } },
    )

    let membership = user.activeWorkspaceId
      ? await MembershipModel.findOne({ workspaceId: user.activeWorkspaceId, userId: user._id })
      : null

    if (!membership) {
      membership = await MembershipModel.findOne({ userId: user._id }).sort({ createdAt: 1 })
    }
    if (!membership) {
      throw new ApiError('No workspace membership found for this account.', 403)
    }

    const workspace = await WorkspaceModel.findById(membership.workspaceId)
    if (!workspace) {
      throw new ApiError('Workspace not found.', 404)
    }
    if (workspace.status === 'suspended') {
      throw new ApiError('This workspace is currently suspended. Contact BizOS 360 support.', 403)
    }

    user.activeWorkspaceId = workspace._id
    user.lastLoginAt = new Date()
    await user.save()

    const subscription = await SubscriptionModel.findOne({ workspaceId: workspace._id })

    await logActivity({
      workspaceId: workspace._id,
      actorId: user._id,
      actorName: user.name,
      actorInitials: user.avatarInitials,
      action: 'signed in to',
      target: workspace.name,
      type: 'security',
    })

    const token = await signSessionToken(
      {
        sub: user._id.toString(),
        workspaceId: workspace._id.toString(),
        rememberMe: parsed.rememberMe,
        emailVerified: true,
      },
      parsed.rememberMe,
    )

    const response = ok({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        initials: user.avatarInitials,
      },
      workspace: {
        id: workspace._id.toString(),
        name: workspace.name,
        slug: workspace.slug,
      },
      membership: {
        id: membership._id.toString(),
        role: membership.role,
        jobTitle: membership.jobTitle,
      },
      subscription: subscription
        ? {
            planId: subscription.planId,
            billingCycle: subscription.billingCycle,
            status: subscription.status,
            seatLimit: subscription.seatLimit,
          }
        : null,
    })

    attachSessionCookie(response, token, parsed.rememberMe)
    return response
  } catch (err) {
    return handleApiError(err)
  }
}
