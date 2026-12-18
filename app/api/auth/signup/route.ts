import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { MembershipModel } from '@/lib/models/membership'
import { SubscriptionModel } from '@/lib/models/subscription'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, fail, handleApiError } from '@/lib/server/api-response'
import {
  generateOtpCode,
  generateSecureToken,
  hashPassword,
  hashSecretToken,
  makeInitials,
} from '@/lib/server/auth'
import { resolveAppBaseUrl, sendAuthEmail } from '@/lib/server/email'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
    company: z.string().trim().min(2, 'Company name must be at least 2 characters.').max(120).optional(),
    email: z.string().trim().email('Enter a valid work email address.').toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
    confirmPassword: z.string().optional(),
  })
  .refine((data) => data.confirmPassword === undefined || data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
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
    const companyName = parsed.company || `${parsed.name.split(/\s+/)[0]}'s Workspace`

    await connectToDatabase()

    const existing = await UserModel.findOne({ email: parsed.email })
    if (existing) {
      throw new ApiError('An account with this email already exists.', 409)
    }

    const passwordHash = await hashPassword(parsed.password)
    const otp = generateOtpCode()
    const rawVerifyToken = generateSecureToken()
    const initials = makeInitials(parsed.name)
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

    const user = await UserModel.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      avatarInitials: initials,
      emailVerified: false,
      otpHash: hashSecretToken(otp),
      otpExpiresAt: expiresAt,
      otpPurpose: 'verify_email',
      verifyTokenHash: hashSecretToken(rawVerifyToken),
      verifyTokenExpiresAt: expiresAt,
    })

    const baseSlug = slugify(companyName)
    let slug = baseSlug
    let counter = 2
    while (await WorkspaceModel.exists({ slug })) {
      slug = `${baseSlug}-${counter++}`
    }

    const workspace = await WorkspaceModel.create({
      name: companyName,
      slug,
      ownerId: user._id,
      legalName: companyName,
      billingEmail: parsed.email,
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
      action: 'created workspace (awaiting email verification)',
      target: companyName,
      type: 'security',
    })

    const emailDelivery = await sendAuthEmail({
      to: parsed.email,
      name: parsed.name,
      otp,
      token: rawVerifyToken,
      purpose: 'verify_email',
      appUrl: resolveAppBaseUrl(request),
    })

    // Do NOT attach an authenticated session cookie while emailVerified is false.
    return created({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        emailVerified: false,
        initials: user.avatarInitials,
      },
      workspace: {
        id: workspace._id.toString(),
        name: workspace.name,
        slug: workspace.slug,
      },
      emailDelivery,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
