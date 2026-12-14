import { z } from 'zod'
import { InvoiceModel } from '@/lib/models/invoice'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const patchInvoiceSchema = z.object({
  clientCompany: z.string().trim().min(1).optional(),
  clientContact: z.string().trim().optional(),
  clientEmail: z.string().trim().email().toLowerCase().optional(),
  project: z.string().trim().optional(),
  issueDate: z.string().optional(),
  dueDate: z.string().optional(),
  status: z.enum(['paid', 'pending', 'overdue', 'draft']).optional(),
  currency: z.enum(['USD', 'EUR', 'GBP']).optional(),
  taxRate: z.number().min(0).max(50).optional(),
  discountAmount: z.number().min(0).optional(),
  items: z.array(z.object({ description: z.string().min(1), quantity: z.number().min(1), unitPrice: z.number().min(0) })).optional(),
  notes: z.string().trim().max(1000).optional(),
  action: z.enum(['mark_paid', 'send_reminder']).optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const parsed = patchInvoiceSchema.parse(await request.json())

    const inv = await InvoiceModel.findOne({ _id: id, workspaceId: ctx.workspace._id })
    if (!inv) throw new ApiError('Invoice not found.', 404)

    const todayIso = new Date().toISOString().slice(0, 10)

    if (parsed.clientCompany !== undefined) inv.clientCompany = parsed.clientCompany
    if (parsed.clientContact !== undefined) inv.clientContact = parsed.clientContact
    if (parsed.clientEmail !== undefined) inv.clientEmail = parsed.clientEmail
    if (parsed.project !== undefined) inv.projectName = parsed.project
    if (parsed.issueDate !== undefined) inv.issueDate = parsed.issueDate
    if (parsed.dueDate !== undefined) inv.dueDate = parsed.dueDate
    if (parsed.status !== undefined) inv.status = parsed.status
    if (parsed.currency !== undefined) inv.currency = parsed.currency
    if (parsed.taxRate !== undefined) inv.taxRate = parsed.taxRate
    if (parsed.discountAmount !== undefined) inv.discountAmount = parsed.discountAmount
    if (parsed.notes !== undefined) inv.notes = parsed.notes

    if (parsed.items) {
      inv.set('items', parsed.items)
    }

    const subtotal = inv.items.reduce(
      (s: number, it: { quantity: number; unitPrice: number }) => s + it.quantity * it.unitPrice,
      0,
    )
    const discounted = Math.max(0, subtotal - (inv.discountAmount || 0))
    inv.subtotal = subtotal
    inv.total = Math.round(discounted * (1 + (inv.taxRate || 0) / 100))

    if (parsed.action === 'mark_paid') {
      inv.status = 'paid'
      inv.paidDate = todayIso
      inv.events.unshift({ label: `Payment recorded (${inv.currency} ${inv.total})`, date: todayIso, method: 'Manual' })
      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: `recorded payment for ${inv.number} from`,
        target: inv.clientCompany,
        type: 'payment',
      })
    } else if (parsed.action === 'send_reminder') {
      inv.reminderSentAt = todayIso
      inv.events.unshift({ label: `Reminder logged for ${inv.clientEmail}`, date: todayIso })
    }

    await inv.save()
    const obj = inv.toObject()

    return ok({
      invoice: {
        id: obj._id.toString(),
        number: obj.number,
        clientCompany: obj.clientCompany,
        clientContact: obj.clientContact,
        clientEmail: obj.clientEmail,
        project: obj.projectName,
        issueDate: obj.issueDate,
        dueDate: obj.dueDate,
        paidDate: obj.paidDate || undefined,
        status: obj.status,
        currency: obj.currency,
        taxRate: obj.taxRate,
        discountAmount: obj.discountAmount,
        subtotal: obj.subtotal,
        total: obj.total,
        items: obj.items.map((it: { _id?: { toString(): string }; description: string; quantity: number; unitPrice: number }) => ({
          id: it._id?.toString() || '',
          description: it.description,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
        })),
        notes: obj.notes,
        events: obj.events.map((ev: { _id?: { toString(): string }; label: string; date: string; method?: string }) => ({
          id: ev._id?.toString() || '',
          label: ev.label,
          date: ev.date,
          method: ev.method || undefined,
        })),
        reminderSentAt: obj.reminderSentAt || undefined,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params
    const deleted = await InvoiceModel.findOneAndDelete({ _id: id, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Invoice not found.', 404)
    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
