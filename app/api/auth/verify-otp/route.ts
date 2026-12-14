import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { UserModel } from '@/lib/models/user'
import { logActivity } from '@/lib/server/activity'
import { ApiError, fail, handleApiError, ok } from '@/lib/server/api-response'
import { getOptionalAuthContext, hashSecretToken } from '@/lib/server/auth'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const verifySchema = z.object({
  email: z.string().trim().email().toLowerCase().optional(),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`verify-otp:${ip}`, 10, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Too many verification attempts. Retry in ${rl.retryAfterSeconds}s.`, 429)
    }

    const body = await request.json()
    const parsed = verifySchema.parse(body)

    await connectToDatabase()

    const ctx = await getOptionalAuthContext()
    const lookupEmail = parsed.email ?? ctx?.user.email
    if (!lookupEmail) {
      throw new ApiError('Email address or active session is required.', 400)
    }

    const user = await UserModel.findOne({ email: lookupEmail }).select('+otpHash +otpExpiresAt +otpPurpose')
    if (!user) {
      throw new ApiError('Account not found.', 404)
    }

    if (user.emailVerified) {
      return ok({ verified: true, email: user.email })
    }

    if (!user.otpHash || !user.otpExpiresAt || user.otpPurpose !== 'verify_email') {
      throw new ApiError('No active verification code found. Request a new code.', 400)
    }

    if (user.otpExpiresAt.getTime() < Date.now()) {
      throw new ApiError('Verification code has expired. Request a new code.', 400)
    }

    if (hashSecretToken(parsed.otp) !== user.otpHash) {
      throw new ApiError('Invalid verification code.', 400)
    }

    user.emailVerified = true
    user.otpHash = undefined
    user.otpExpiresAt = undefined
    user.otpPurpose = undefined
    await user.save()

    if (user.activeWorkspaceId) {
      await logActivity({
        workspaceId: user.activeWorkspaceId,
        actorId: user._id,
        actorName: user.name,
        actorInitials: user.avatarInitials,
        action: 'verified email address',
        target: user.email,
        type: 'security',
      })
    }

    return ok({ verified: true, email: user.email })
  } catch (err) {
    return handleApiError(err)
  }
}
