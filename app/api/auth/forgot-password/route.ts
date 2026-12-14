import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { UserModel } from '@/lib/models/user'
import { fail, handleApiError, ok } from '@/lib/server/api-response'
import { generateOtpCode, hashSecretToken } from '@/lib/server/auth'
import { sendOtpEmail } from '@/lib/server/email'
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
          devMode: false,
          message: 'If an account matches this email, a reset code has been issued.',
        },
      })
    }

    const otp = generateOtpCode()
    user.otpHash = hashSecretToken(otp)
    user.otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000)
    user.otpPurpose = 'reset_password'
    await user.save()

    const emailDelivery = await sendOtpEmail({
      to: user.email,
      name: user.name,
      otp,
      purpose: 'reset_password',
    })

    return ok({ submitted: true, emailDelivery })
  } catch (err) {
    return handleApiError(err)
  }
}
