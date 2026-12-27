import mongoose from 'mongoose'
import { z } from 'zod'
import { SupportTicketModel } from '@/lib/models/support-ticket'
import { logAdminAction, requireAdminAuth } from '@/lib/server/admin-auth'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { getClientIp } from '@/lib/server/rate-limit'

const patchTicketSchema = z.object({
  status: z.enum(['Open', 'In Progress', 'Waiting on Customer', 'Resolved', 'Closed']),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdminAuth()
    const { id } = await context.params
    if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid ticket ID.', 400)

    const parsed = patchTicketSchema.parse(await request.json())
    const ticket = await SupportTicketModel.findById(id)
    if (!ticket) throw new ApiError('Support ticket not found.', 404)

    ticket.status = parsed.status
    await ticket.save()

    await logAdminAction({
      actor: admin.email,
      action: `Updated ticket status to ${parsed.status}`,
      target: ticket.ticketNumber,
      category: 'Workspace',
      ipAddress: getClientIp(request),
    })

    return ok({
      ticket: {
        id: ticket._id.toString(),
        status: ticket.status,
        updatedAt: new Date(ticket.updatedAt).toISOString().slice(0, 10),
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
