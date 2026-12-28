import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { MembershipModel } from '@/lib/models/membership'
import { UserModel } from '@/lib/models/user'
import { logActivity } from '@/lib/server/activity'
import { ApiError, fail, handleApiError, ok } from '@/lib/server/api-response'
import {
  attachSessionCookie,
  getOptionalAuthContext,
  hashSecretToken,
  signSessionToken,
} from '@/lib/server/auth'
import { sendTransactionalEmail } from '@/lib/server/email'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const verifySchema = z.object({
  email: z.string().trim().email().toLowerCase().optional(),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.').optional(),
  token: z.string().trim().min(16, 'Invalid verification token.').max(256).optional(),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`verify-otp:${ip}`, 15, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Too many verification attempts. Retry in ${rl.retryAfterSeconds}s.`, 429)
    }

    const body = await request.json()
    const parsed = verifySchema.parse(body)

    if (!parsed.otp && !parsed.token) {
      throw new ApiError('Provide either a verification token or a 6-digit verification code.', 400)
    }

    await connectToDatabase()

    let user = null
    if (parsed.token) {
      const tokenHash = hashSecretToken(parsed.token)
      const query: Record<string, unknown> = { verifyTokenHash: tokenHash }
      if (parsed.email) query.email = parsed.email
      user = await UserModel.findOne(query).select(
        '+otpHash +otpExpiresAt +otpPurpose +verifyTokenHash +verifyTokenExpiresAt',
      )
      if (!user) {
        throw new ApiError('This verification link is invalid or has already been used.', 400)
      }
      if (!user.verifyTokenExpiresAt || user.verifyTokenExpiresAt.getTime() < Date.now()) {
        throw new ApiError('This verification link has expired. Request a new verification email.', 400)
      }
    } else {
      const ctx = await getOptionalAuthContext()
      const lookupEmail = parsed.email ?? ctx?.user.email
      if (!lookupEmail) {
        throw new ApiError('Email address is required.', 400)
      }
      user = await UserModel.findOne({ email: lookupEmail }).select(
        '+otpHash +otpExpiresAt +otpPurpose +verifyTokenHash +verifyTokenExpiresAt',
      )
      if (!user) {
        throw new ApiError('Account not found.', 404)
      }
      if (user.emailVerified) {
        return ok({ verified: true, alreadyVerified: true, email: user.email })
      }
      if (!user.otpHash || !user.otpExpiresAt || user.otpPurpose !== 'verify_email') {
        throw new ApiError('No active verification code found. Request a new verification email.', 400)
      }
      if (user.otpExpiresAt.getTime() < Date.now()) {
        throw new ApiError('Verification code has expired. Request a new verification email.', 400)
      }
      if (hashSecretToken(parsed.otp!) !== user.otpHash) {
        throw new ApiError('Invalid verification code.', 400)
      }
    }

    user.emailVerified = true
    user.otpHash = undefined
    user.otpExpiresAt = undefined
    user.otpPurpose = undefined
    user.verifyTokenHash = undefined
    user.verifyTokenExpiresAt = undefined
    await user.save()

    await MembershipModel.updateMany(
      { email: user.email, $or: [{ userId: null }, { userId: { $exists: false } }] },
      { $set: { userId: user._id, status: 'Active' }, $unset: { inviteToken: '' } },
    )

    let workspaceId = user.activeWorkspaceId?.toString()
    if (!workspaceId) {
      const membership = await MembershipModel.findOne({ userId: user._id }).sort({ createdAt: 1 })
      if (membership) {
        workspaceId = membership.workspaceId.toString()
        user.activeWorkspaceId = membership.workspaceId
        await user.save()
      }
    }

    if (workspaceId) {
      await logActivity({
        workspaceId,
        actorId: user._id,
        actorName: user.name,
        actorInitials: user.avatarInitials,
        action: 'verified email address',
        target: user.email,
        type: 'security',
      })
      void sendTransactionalEmail({
        to: user.email,
        subject: 'Welcome to BizOS 360',
        heading: `Welcome aboard, ${user.name}!`,
        body: 'Your email address is verified and your BizOS 360 workspace is ready. Start organizing clients, projects, tasks, HR, payroll, and billing in one place.',
        ctaLabel: 'Open Dashboard',
        ctaPath: '/overview',
        workspaceId,
        userId: user._id,
        category: 'system',
        eventType: 'welcome',
      })
    }

    const response = ok({ verified: true, email: user.email })
    if (workspaceId) {
      const sessionJwt = await signSessionToken(
        { sub: user._id.toString(), workspaceId, rememberMe: true, emailVerified: true },
        true,
      )
      attachSessionCookie(response, sessionJwt, true)
    }

    return response
  } catch (err) {
    return handleApiError(err)
  }
}
