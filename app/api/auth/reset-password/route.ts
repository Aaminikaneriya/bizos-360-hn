import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { UserModel } from '@/lib/models/user'
import { logActivity } from '@/lib/server/activity'
import { ApiError, fail, handleApiError, ok } from '@/lib/server/api-response'
import { hashPassword, hashSecretToken } from '@/lib/server/auth'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const resetSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit reset code.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Too many reset attempts. Retry in ${rl.retryAfterSeconds}s.`, 429)
    }

    const body = await request.json()
    const parsed = resetSchema.parse(body)

    await connectToDatabase()

    const user = await UserModel.findOne({ email: parsed.email }).select('+otpHash +otpExpiresAt +otpPurpose')
    if (!user || !user.otpHash || !user.otpExpiresAt || user.otpPurpose !== 'reset_password') {
      throw new ApiError('Invalid or expired password reset code.', 400)
    }

    if (user.otpExpiresAt.getTime() < Date.now()) {
      throw new ApiError('Password reset code has expired. Request a new one.', 400)
    }

    if (hashSecretToken(parsed.otp) !== user.otpHash) {
      throw new ApiError('Invalid password reset code.', 400)
    }

    user.passwordHash = await hashPassword(parsed.newPassword)
    user.otpHash = undefined
    user.otpExpiresAt = undefined
    user.otpPurpose = undefined
    user.emailVerified = true
    user.sessionVersion = (user.sessionVersion ?? 0) + 1
    await user.save()

    if (user.activeWorkspaceId) {
      await logActivity({
        workspaceId: user.activeWorkspaceId,
        actorId: user._id,
        actorName: user.name,
        actorInitials: user.avatarInitials,
        action: 'reset account password',
        target: user.email,
        type: 'security',
      })
    }

    return ok({ reset: true })
  } catch (err) {
    return handleApiError(err)
  }
}
