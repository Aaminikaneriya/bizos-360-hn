import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { UserModel } from '@/lib/models/user'
import { ApiError, fail, handleApiError, ok } from '@/lib/server/api-response'
import { generateOtpCode, getOptionalAuthContext, hashSecretToken } from '@/lib/server/auth'
import { assertEmailConfigured, sendOtpEmail } from '@/lib/server/email'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const resendSchema = z.object({
  email: z.string().trim().email().toLowerCase().optional(),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`resend-otp:${ip}`, 5, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Please wait ${rl.retryAfterSeconds}s before requesting another code.`, 429)
    }

    const body = await request.json().catch(() => ({}))
    const parsed = resendSchema.parse(body)
    assertEmailConfigured()

    await connectToDatabase()

    const ctx = await getOptionalAuthContext()
    const targetEmail = parsed.email ?? ctx?.user.email
    if (!targetEmail) {
      throw new ApiError('Email address or active session is required.', 400)
    }

    const user = await UserModel.findOne({ email: targetEmail })
    if (!user) {
      throw new ApiError('Account not found.', 404)
    }

    if (user.emailVerified) {
      return ok({ alreadyVerified: true, email: user.email })
    }

    const otp = generateOtpCode()
    user.otpHash = hashSecretToken(otp)
    user.otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000)
    user.otpPurpose = 'verify_email'
    await user.save()

    const emailDelivery = await sendOtpEmail({
      to: user.email,
      name: user.name,
      otp,
      purpose: 'verify_email',
    })

    return ok({ email: user.email, emailDelivery })
  } catch (err) {
    return handleApiError(err)
  }
}
