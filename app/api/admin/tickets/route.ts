import { SupportTicketModel } from '@/lib/models/support-ticket'
import { requireAdminAuth } from '@/lib/server/admin-auth'
import { handleApiError, ok } from '@/lib/server/api-response'

export async function GET(request: Request) {
  try {
    await requireAdminAuth()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const priority = searchParams.get('priority') || 'all'
    const q = (searchParams.get('q') || '').trim().toLowerCase()

    const tickets = await SupportTicketModel.find({}).sort({ createdAt: -1 }).lean()
    const mapped = tickets.map((t) => ({
      id: t._id.toString(),
      ticketNumber: t.ticketNumber,
      subject: t.subject,
      workspaceName: t.workspaceName,
      requesterName: t.requesterName,
      requesterEmail: t.requesterEmail,
      category: t.category,
      priority: t.priority,
      status: t.status,
      createdAt: t.createdAt ? new Date(t.createdAt).toISOString().slice(0, 10) : '',
      updatedAt: t.updatedAt ? new Date(t.updatedAt).toISOString().slice(0, 10) : '',
      message: t.message,
    }))

    const filtered = mapped.filter((t) => {
      if (status !== 'all' && t.status !== status) return false
      if (priority !== 'all' && t.priority !== priority) return false
      if (!q) return true
      return `${t.ticketNumber} ${t.subject} ${t.workspaceName} ${t.requesterName} ${t.requesterEmail}`
        .toLowerCase()
        .includes(q)
    })

    return ok({ tickets: filtered })
  } catch (err) {
    return handleApiError(err)
  }
}
