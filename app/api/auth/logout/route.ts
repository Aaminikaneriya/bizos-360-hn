import { ok } from '@/lib/server/api-response'
import { clearSessionCookie, getOptionalAuthContext, revokeUserSessions } from '@/lib/server/auth'

export async function POST() {
  try {
    const ctx = await getOptionalAuthContext()
    if (ctx) await revokeUserSessions(ctx.user._id)
  } catch (err) {
    console.error('[BizOS Auth] Session revocation failed during logout:', err)
  }
  const response = ok({ signedOut: true })
  clearSessionCookie(response)
  return response
}
