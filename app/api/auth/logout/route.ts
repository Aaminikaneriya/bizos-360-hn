import { ok } from '@/lib/server/api-response'
import { clearSessionCookie } from '@/lib/server/auth'

export async function POST() {
  const response = ok({ signedOut: true })
  clearSessionCookie(response)
  return response
}
