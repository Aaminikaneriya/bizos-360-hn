import { cookies } from 'next/headers'
import {
  ADMIN_SESSION_COOKIE,
  clearAdminSessionCookie,
  getOrCreateAdminConfig,
  logAdminAction,
  verifyAdminSessionToken,
} from '@/lib/server/admin-auth'
import { ok } from '@/lib/server/api-response'
import { getClientIp } from '@/lib/server/rate-limit'

export async function POST(request: Request) {
  const cookieStore = await cookies()
  const raw = cookieStore.get(ADMIN_SESSION_COOKIE)?.value
  const payload = raw ? await verifyAdminSessionToken(raw) : null

  if (payload) {
    const cfg = await getOrCreateAdminConfig()
    const target = cfg.sessions.find((s) => s.sessionId === payload.jti)
    if (target) {
      target.revoked = true
      await cfg.save()
    }
    await logAdminAction({
      actor: cfg.ownerEmail || payload.email,
      action: 'Signed out of Super Admin Console',
      target: 'Super Admin Session',
      category: 'Auth',
      ipAddress: getClientIp(request),
    })
  }

  const response = ok({ loggedOut: true })
  clearAdminSessionCookie(response)
  return response
}
