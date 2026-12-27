import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAdminAuth } from '@/lib/server/admin-auth'

export async function GET() {
  try {
    const { config, sessionId } = await requireAdminAuth()
    return ok({
      authenticated: true,
      sessionId,
      admin: {
        name: config.ownerName,
        email: config.ownerEmail,
        timezone: config.timezone,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
