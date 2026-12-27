import { AdminLogModel } from '@/lib/models/admin-log'
import { requireAdminAuth } from '@/lib/server/admin-auth'
import { handleApiError, ok } from '@/lib/server/api-response'

export async function GET(request: Request) {
  try {
    await requireAdminAuth()
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category') || 'all'
    const q = (searchParams.get('q') || '').trim().toLowerCase()

    const logs = await AdminLogModel.find({}).sort({ createdAt: -1 }).limit(150).lean()
    const mapped = logs.map((l) => ({
      id: l._id.toString(),
      actor: l.actor,
      action: l.action,
      target: l.target,
      category: l.category,
      ipAddress: l.ipAddress,
      timestamp: l.createdAt ? new Date(l.createdAt).toISOString().replace('T', ' ').slice(0, 16) : '',
    }))

    const filtered = mapped.filter((l) => {
      if (category !== 'all' && l.category !== category) return false
      if (!q) return true
      return `${l.actor} ${l.action} ${l.target} ${l.ipAddress}`.toLowerCase().includes(q)
    })

    return ok({ logs: filtered })
  } catch (err) {
    return handleApiError(err)
  }
}
