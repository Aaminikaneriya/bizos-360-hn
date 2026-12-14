import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { MembershipModel } from '@/lib/models/membership'
import { SubscriptionModel } from '@/lib/models/subscription'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, fail, handleApiError } from '@/lib/server/api-response'
import {
  attachSessionCookie,
  generateOtpCode,
  hashPassword,
  hashSecretToken,
  makeInitials,
  signSessionToken,
} from '@/lib/server/auth'
import { assertEmailConfigured, sendOtpEmail } from '@/lib/server/email'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  company: z.string().trim().min(2, 'Company name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Enter a valid work email address.').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
})

function slugify(input: string) {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'workspace'
  )
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`signup:${ip}`, 10, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Too many signup attempts. Retry in ${rl.retryAfterSeconds}s.`, 429)
    }

    const body = await request.json()
    const parsed = signupSchema.parse(body)
    assertEmailConfigured()

    await connectToDatabase()

    const existing = await UserModel.findOne({ email: parsed.email })
    if (existing) {
      throw new ApiError('An account with this email already exists.', 409)
    }

    const passwordHash = await hashPassword(parsed.password)
    const otp = generateOtpCode()
    const otpHash = hashSecretToken(otp)
    const initials = makeInitials(parsed.name)

    const user = await UserModel.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      avatarInitials: initials,
      emailVerified: false,
      otpHash,
      otpExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      otpPurpose: 'verify_email',
    })

    const baseSlug = slugify(parsed.company)
    let slug = baseSlug
    let counter = 2
    while (await WorkspaceModel.exists({ slug })) {
      slug = `${baseSlug}-${counter++}`
    }

    const workspace = await WorkspaceModel.create({
      name: parsed.company,
      slug,
      ownerId: user._id,
      legalName: parsed.company,
      billingEmail: parsed.email,
      onboardingCompleted: false,
    })

    user.activeWorkspaceId = workspace._id
    await user.save()

    await MembershipModel.create({
      workspaceId: workspace._id,
      userId: user._id,
      role: 'Owner',
      name: parsed.name,
      email: parsed.email,
      initials,
      jobTitle: 'Workspace Owner',
      department: 'Executive',
      status: 'Active',
    })

    await SubscriptionModel.create({
      workspaceId: workspace._id,
      planId: 'free',
      billingCycle: 'monthly',
      status: 'active',
      seatLimit: 2,
    })

    await logActivity({
      workspaceId: workspace._id,
      actorId: user._id,
      actorName: parsed.name,
      actorInitials: initials,
      action: 'created workspace',
      target: parsed.company,
      type: 'security',
    })

    const emailDelivery = await sendOtpEmail({
      to: parsed.email,
      name: parsed.name,
      otp,
      purpose: 'verify_email',
    })

    const token = await signSessionToken(
      { sub: user._id.toString(), workspaceId: workspace._id.toString(), rememberMe: true },
      true,
    )

    const response = created({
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
      emailDelivery,
    })

    attachSessionCookie(response, token, true)
    return response
  } catch (err) {
    return handleApiError(err)
  }
}
