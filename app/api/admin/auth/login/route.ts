import crypto from 'node:crypto'
import { z } from 'zod'
import {
  attachAdminSessionCookie,
  getOrCreateAdminConfig,
  logAdminAction,
  signAdminSessionToken,
  verifySuperAdminCredential,
} from '@/lib/server/admin-auth'
import { ApiError, fail, handleApiError, ok } from '@/lib/server/api-response'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const adminLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid administrator email.').toLowerCase().optional(),
  password: z.string().min(1, 'Admin access password is required.'),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Too many admin login attempts. Retry in ${rl.retryAfterSeconds}s.`, 429)
    }

    const parsed = adminLoginSchema.parse(await request.json())
    const cfg = await getOrCreateAdminConfig()

    if (parsed.email && cfg.ownerEmail && parsed.email !== cfg.ownerEmail.toLowerCase()) {
      throw new ApiError('Invalid administrator credentials.', 401)
    }

    const valid = await verifySuperAdminCredential(parsed.password, cfg)
    if (!valid) {
      if (cfg.logAdminSignins) {
        await logAdminAction({
          actor: parsed.email || 'Unknown',
          action: 'Failed Super Admin sign-in attempt',
          target: '/admin',
          category: 'Auth',
          ipAddress: ip,
        })
      }
      throw new ApiError('Invalid administrator credentials.', 401)
    }

    const sessionId = crypto.randomUUID()
    const ua = (request.headers.get('user-agent') || 'Browser session').slice(0, 80)

    cfg.sessions.unshift({
      sessionId,
      device: ua,
      location: 'Web Console',
      ipAddress: ip,
      lastSeenAt: new Date(),
      revoked: false,
    })
    if (cfg.sessions.length > 15) {
      cfg.sessions.splice(15)
    }
    await cfg.save()

    if (cfg.logAdminSignins) {
      await logAdminAction({
        actor: cfg.ownerEmail || 'owner@bizos360.com',
        action: 'Signed in to Super Admin Console',
        target: 'Super Admin Session',
        category: 'Auth',
        ipAddress: ip,
      })
    }

    const token = await signAdminSessionToken({
      sub: 'super_admin',
      jti: sessionId,
      email: cfg.ownerEmail || 'owner@bizos360.com',
    })

    const response = ok({
      authenticated: true,
      admin: {
        name: cfg.ownerName,
        email: cfg.ownerEmail,
        timezone: cfg.timezone,
      },
    })
    attachAdminSessionCookie(response, token)
    return response
  } catch (err) {
    return handleApiError(err)
  }
}
