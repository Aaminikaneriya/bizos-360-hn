import { z } from 'zod'
import { SupportTicketModel } from '@/lib/models/support-ticket'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const ticketSchema = z.object({
  subject: z.string().trim().min(4).max(200),
  category: z.enum(['Billing', 'Access & Auth', 'Technical', 'Data & Export']).default('Technical'),
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).default('Medium'),
  message: z.string().trim().min(10).max(3000),
})

export async function GET() {
  try {
    const ctx = await requireAuth()
    const tickets = await SupportTicketModel.find({ workspaceId: ctx.workspace._id }).sort({ createdAt: -1 }).lean()
    return ok({
      tickets: tickets.map((t) => ({
        id: t._id.toString(),
        ticketNumber: t.ticketNumber,
        subject: t.subject,
        category: t.category,
        priority: t.priority,
        status: t.status,
        createdAt: t.createdAt ? new Date(t.createdAt).toISOString().slice(0, 10) : '',
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const parsed = ticketSchema.parse(await request.json())

    const count = await SupportTicketModel.countDocuments({})
    const ticketNumber = `TCK-${1001 + count}`

    const doc = await SupportTicketModel.create({
      ticketNumber,
      subject: parsed.subject,
      workspaceId: ctx.workspace._id,
      workspaceName: ctx.workspace.name,
      requesterName: ctx.user.name,
      requesterEmail: ctx.user.email,
      category: parsed.category,
      priority: parsed.priority,
      status: 'Open',
      message: parsed.message,
    })

    return created({
      ticket: {
        id: doc._id.toString(),
        ticketNumber: doc.ticketNumber,
        status: doc.status,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
