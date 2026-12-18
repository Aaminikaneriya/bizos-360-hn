import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { UserModel } from '@/lib/models/user'
import { fail, handleApiError, ok } from '@/lib/server/api-response'
import { generateOtpCode, generateSecureToken, hashSecretToken } from '@/lib/server/auth'
import { resolveAppBaseUrl, sendAuthEmail } from '@/lib/server/email'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Too many reset requests. Retry in ${rl.retryAfterSeconds}s.`, 429)
    }

    const body = await request.json()
    const parsed = forgotSchema.parse(body)

    await connectToDatabase()

    const user = await UserModel.findOne({ email: parsed.email })
    if (!user) {
      return ok({
        submitted: true,
        emailDelivery: {
          sent: false,
          configured: Boolean(process.env.RESEND_API_KEY?.trim()),
          devMode: false,
          message: 'If an account matches this email, password reset instructions have been issued.',
        },
      })
    }

    const otp = generateOtpCode()
    const rawResetToken = generateSecureToken()
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

    user.otpHash = hashSecretToken(otp)
    user.otpExpiresAt = expiresAt
    user.otpPurpose = 'reset_password'
    user.resetTokenHash = hashSecretToken(rawResetToken)
    user.resetTokenExpiresAt = expiresAt
    await user.save()

    const emailDelivery = await sendAuthEmail({
      to: user.email,
      name: user.name,
      otp,
      token: rawResetToken,
      purpose: 'reset_password',
      appUrl: resolveAppBaseUrl(request),
    })

    return ok({ submitted: true, emailDelivery })
  } catch (err) {
    return handleApiError(err)
  }
}
