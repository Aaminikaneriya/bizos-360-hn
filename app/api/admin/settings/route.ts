import { z } from 'zod'
import {
  logAdminAction,
  requireAdminAuth,
  verifySuperAdminCredential,
} from '@/lib/server/admin-auth'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { hashPassword } from '@/lib/server/auth'
import { getClientIp } from '@/lib/server/rate-limit'

const patchAdminSettingsSchema = z.discriminatedUnion('section', [
  z.object({
    section: z.literal('profile'),
    ownerName: z.string().trim().min(2).max(120),
    ownerEmail: z.string().trim().email().toLowerCase(),
    timezone: z.string().trim().min(2).max(80),
  }),
  z.object({
    section: z.literal('password'),
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8).max(128),
  }),
  z.object({
    section: z.literal('security'),
    enforceMfa: z.boolean(),
    strictCookieOrigin: z.boolean(),
    logAdminSignins: z.boolean(),
  }),
  z.object({
    section: z.literal('platform'),
    allowSignups: z.boolean(),
    maintenanceMode: z.boolean(),
    trialDays: z.number().min(0).max(90),
    supportEmail: z.string().trim().email().toLowerCase(),
  }),
  z.object({
    section: z.literal('revoke_session'),
    sessionId: z.string().min(1),
  }),
])

export async function GET() {
  try {
    const admin = await requireAdminAuth()
    const cfg = admin.config
    return ok({
      profile: {
        ownerName: cfg.ownerName,
        ownerEmail: cfg.ownerEmail,
        timezone: cfg.timezone,
      },
      security: {
        enforceMfa: cfg.enforceMfa,
        strictCookieOrigin: cfg.strictCookieOrigin,
        logAdminSignins: cfg.logAdminSignins,
      },
      platform: {
        allowSignups: cfg.allowSignups,
        maintenanceMode: cfg.maintenanceMode,
        trialDays: cfg.trialDays,
        supportEmail: cfg.supportEmail,
      },
      sessions: cfg.sessions
        .filter((s) => !s.revoked)
        .map((s) => ({
          id: s.sessionId,
          device: s.device,
          location: s.ipAddress || s.location,
          lastSeen: s.lastSeenAt ? new Date(s.lastSeenAt).toISOString().replace('T', ' ').slice(0, 16) : 'Active',
          current: s.sessionId === admin.sessionId,
        })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdminAuth()
    const parsed = patchAdminSettingsSchema.parse(await request.json())
    const cfg = admin.config
    const ip = getClientIp(request)

    if (parsed.section === 'profile') {
      cfg.ownerName = parsed.ownerName
      cfg.ownerEmail = parsed.ownerEmail
      cfg.timezone = parsed.timezone
      await cfg.save()

      await logAdminAction({
        actor: admin.email,
        action: 'Updated Super Admin profile',
        target: parsed.ownerEmail,
        category: 'Settings',
        ipAddress: ip,
      })
    } else if (parsed.section === 'password') {
      const matches = await verifySuperAdminCredential(parsed.currentPassword, cfg)
      if (!matches) {
        throw new ApiError('Current administrator password is incorrect.', 400)
      }
      cfg.passwordHash = await hashPassword(parsed.newPassword)
      await cfg.save()

      await logAdminAction({
        actor: admin.email,
        action: 'Rotated Super Admin password',
        target: 'Super Admin Credentials',
        category: 'Settings',
        ipAddress: ip,
      })
    } else if (parsed.section === 'security') {
      cfg.enforceMfa = parsed.enforceMfa
      cfg.strictCookieOrigin = parsed.strictCookieOrigin
      cfg.logAdminSignins = parsed.logAdminSignins
      await cfg.save()

      await logAdminAction({
        actor: admin.email,
        action: 'Updated security controls',
        target: 'Super Admin Security',
        category: 'Settings',
        ipAddress: ip,
      })
    } else if (parsed.section === 'platform') {
      cfg.allowSignups = parsed.allowSignups
      cfg.maintenanceMode = parsed.maintenanceMode
      cfg.trialDays = parsed.trialDays
      cfg.supportEmail = parsed.supportEmail
      await cfg.save()

      await logAdminAction({
        actor: admin.email,
        action: 'Updated platform configuration',
        target: parsed.supportEmail,
        category: 'Settings',
        ipAddress: ip,
      })
    } else if (parsed.section === 'revoke_session') {
      const sess = cfg.sessions.find((s) => s.sessionId === parsed.sessionId)
      if (!sess) throw new ApiError('Session not found.', 404)
      if (sess.sessionId === admin.sessionId) {
        throw new ApiError('Use Sign out to close your current session.', 400)
      }
      sess.revoked = true
      await cfg.save()

      await logAdminAction({
        actor: admin.email,
        action: 'Revoked Super Admin session',
        target: sess.sessionId,
        category: 'Auth',
        ipAddress: ip,
      })
    }

    return ok({ saved: true })
  } catch (err) {
    return handleApiError(err)
  }
}
