import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { UserModel } from '@/lib/models/user'
import { ApiError, fail, handleApiError, ok } from '@/lib/server/api-response'
import {
  generateOtpCode,
  generateSecureToken,
  getOptionalAuthContext,
  hashSecretToken,
} from '@/lib/server/auth'
import { resolveAppBaseUrl, sendAuthEmail } from '@/lib/server/email'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const resendSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase().optional(),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`resend-otp:${ip}`, 5, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Please wait ${rl.retryAfterSeconds}s before requesting another verification email.`, 429)
    }

    const body = await request.json().catch(() => ({}))
    const parsed = resendSchema.parse(body)

    await connectToDatabase()

    const ctx = await getOptionalAuthContext()
    const targetEmail = parsed.email ?? ctx?.user.email
    if (!targetEmail) {
      throw new ApiError('Enter your registered email address to resend verification.', 400)
    }

    const user = await UserModel.findOne({ email: targetEmail })
    if (!user) {
      throw new ApiError('No account found with that email address.', 404)
    }

    if (user.emailVerified) {
      return ok({ alreadyVerified: true, email: user.email })
    }

    const otp = generateOtpCode()
    const rawVerifyToken = generateSecureToken()
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

    user.otpHash = hashSecretToken(otp)
    user.otpExpiresAt = expiresAt
    user.otpPurpose = 'verify_email'
    user.verifyTokenHash = hashSecretToken(rawVerifyToken)
    user.verifyTokenExpiresAt = expiresAt
    await user.save()

    const emailDelivery = await sendAuthEmail({
      to: user.email,
      name: user.name,
      otp,
      token: rawVerifyToken,
      purpose: 'verify_email',
      appUrl: resolveAppBaseUrl(request),
    })

    return ok({ email: user.email, emailDelivery })
  } catch (err) {
    return handleApiError(err)
  }
}
