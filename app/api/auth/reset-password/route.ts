import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { UserModel } from '@/lib/models/user'
import { logActivity } from '@/lib/server/activity'
import { ApiError, fail, handleApiError, ok } from '@/lib/server/api-response'
import { hashPassword, hashSecretToken } from '@/lib/server/auth'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const resetSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address.').toLowerCase().optional(),
    otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit reset code.').optional(),
    token: z.string().trim().min(16, 'Invalid reset token.').max(256).optional(),
    newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
    confirmPassword: z.string().optional(),
  })
  .refine((d) => d.confirmPassword === undefined || d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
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

    if (!parsed.token && (!parsed.email || !parsed.otp)) {
      throw new ApiError('Provide a valid reset token or both your email and 6-digit reset code.', 400)
    }

    await connectToDatabase()

    let user = null
    if (parsed.token) {
      const tokenHash = hashSecretToken(parsed.token)
      const query: Record<string, unknown> = { resetTokenHash: tokenHash }
      if (parsed.email) query.email = parsed.email
      user = await UserModel.findOne(query).select(
        '+otpHash +otpExpiresAt +otpPurpose +resetTokenHash +resetTokenExpiresAt',
      )
      if (!user) {
        throw new ApiError('This password reset link is invalid or has already been used.', 400)
      }
      if (!user.resetTokenExpiresAt || user.resetTokenExpiresAt.getTime() < Date.now()) {
        throw new ApiError('This password reset link has expired. Request a new reset email.', 400)
      }
    } else {
      user = await UserModel.findOne({ email: parsed.email }).select(
        '+otpHash +otpExpiresAt +otpPurpose +resetTokenHash +resetTokenExpiresAt',
      )
      if (!user || !user.otpHash || !user.otpExpiresAt || user.otpPurpose !== 'reset_password') {
        throw new ApiError('Invalid or already-used password reset code.', 400)
      }
      if (user.otpExpiresAt.getTime() < Date.now()) {
        throw new ApiError('Password reset code has expired. Request a new one.', 400)
      }
      if (hashSecretToken(parsed.otp!) !== user.otpHash) {
        throw new ApiError('Invalid password reset code.', 400)
      }
    }

    user.passwordHash = await hashPassword(parsed.newPassword)
    // Invalidate both reset token and OTP after single use
    user.resetTokenHash = undefined
    user.resetTokenExpiresAt = undefined
    user.otpHash = undefined
    user.otpExpiresAt = undefined
    user.otpPurpose = undefined
    user.verifyTokenHash = undefined
    user.verifyTokenExpiresAt = undefined
    user.emailVerified = true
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

    return ok({ reset: true, email: user.email })
  } catch (err) {
    return handleApiError(err)
  }
}
