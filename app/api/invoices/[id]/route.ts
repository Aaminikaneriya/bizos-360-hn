import { z } from 'zod'
import { invoiceStatuses, roundMoney } from '@/lib/invoices-data'
import { ClientModel } from '@/lib/models/client'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { InvoiceModel, type InvoiceDoc } from '@/lib/models/invoice'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  recalculateInvoiceTotals,
  serializeInvoice,
  syncPaymentToFinance,
} from '@/lib/server/invoices'

const patchInvoiceSchema = z.object({
  clientId: z.string().optional(),
  clientCompany: z.string().trim().min(1).max(160).optional(),
  clientContact: z.string().trim().max(120).optional(),
  clientEmail: z.string().trim().email().toLowerCase().optional(),
  project: z.string().trim().max(160).optional(),
  issueDate: z.string().regex(ISO_DATE_RE).optional(),
  dueDate: z.string().regex(ISO_DATE_RE).optional(),
  paymentTerms: z.string().trim().max(40).optional(),
  status: z.enum(invoiceStatuses).optional(),
  currency: z.enum(['USD', 'EUR', 'GBP']).optional(),
  taxRate: z.number().min(0).max(50).optional(),
  discountAmount: z.number().min(0).max(10_000_000).optional(),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(200),
        quantity: z.number().min(0.01).max(100_000),
        unitPrice: z.number().min(0).max(10_000_000),
        taxRate: z.number().min(0).max(50).optional().default(0),
      }),
    )
    .min(1)
    .optional(),
  notes: z.string().trim().max(1200).optional(),
  action: z.enum(['mark_paid', 'send_reminder', 'mark_sent', 'cancel']).optional(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'invoice')

    const inv = (await InvoiceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id }).lean()) as unknown as InvoiceDoc | null
    if (!inv) throw new ApiError('Invoice not found.', 404)

    return ok({ invoice: serializeInvoice(inv, { includeShareToken: true }) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'invoice')
    const parsed = patchInvoiceSchema.parse(await request.json())

    const inv = (await InvoiceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })) as InvoiceDoc | null
    if (!inv) throw new ApiError('Invoice not found.', 404)

    const todayIso = new Date().toISOString().slice(0, 10)

    if (parsed.clientId) {
      const clientObjId = assertValidObjectId(parsed.clientId, 'client')
      const client = await ClientModel.findOne({ _id: clientObjId, workspaceId: ctx.workspace._id }).select('_id')
      if (!client) throw new ApiError('Client not found in this workspace.', 404)
      inv.clientId = client._id
    }

    if (parsed.clientCompany !== undefined) inv.clientCompany = parsed.clientCompany
    if (parsed.clientContact !== undefined) inv.clientContact = parsed.clientContact
    if (parsed.clientEmail !== undefined) inv.clientEmail = parsed.clientEmail
    if (parsed.project !== undefined) inv.projectName = parsed.project
    if (parsed.issueDate !== undefined) inv.issueDate = parsed.issueDate
    if (parsed.dueDate !== undefined) inv.dueDate = parsed.dueDate
    if (parsed.paymentTerms !== undefined) inv.paymentTerms = parsed.paymentTerms
    if (parsed.status !== undefined) inv.status = parsed.status
    if (parsed.currency !== undefined) inv.currency = parsed.currency
    if (parsed.taxRate !== undefined) inv.taxRate = parsed.taxRate
    if (parsed.discountAmount !== undefined) inv.discountAmount = parsed.discountAmount
    if (parsed.notes !== undefined) inv.notes = parsed.notes
    if (parsed.items) inv.set('items', parsed.items)

    if (inv.dueDate < inv.issueDate) {
      throw new ApiError('Due date must be on or after the issue date.', 400)
    }

    recalculateInvoiceTotals(inv, todayIso)

    if (parsed.action === 'mark_paid') {
      const remaining = roundMoney(Math.max(0, inv.total - (inv.payments || []).reduce((s, p) => s + p.amount, 0)))
      if (remaining > 0) {
        const txId = await syncPaymentToFinance({
          workspaceId: ctx.workspace._id,
          invoiceNumber: inv.number,
          clientCompany: inv.clientCompany,
          projectName: inv.projectName,
          currency: inv.currency,
          amount: remaining,
          date: todayIso,
          method: 'Bank Transfer',
          externalReference: `FULL-${inv.number}-${todayIso}`,
          notes: 'Marked paid in full',
          actorId: ctx.user._id,
          actorName: ctx.user.name,
        })
        inv.payments.push({
          amount: remaining,
          date: todayIso,
          method: 'Bank Transfer',
          reference: `FULL-${inv.number}-${todayIso}`,
          notes: 'Marked paid in full',
          recordedById: ctx.user._id,
          recordedByName: ctx.user.name,
          financeTransactionId: txId,
        } as typeof inv.payments[number])
      }
      inv.status = 'paid'
      inv.paidDate = todayIso
      inv.amountPaid = inv.total
      inv.balanceDue = 0
      inv.events.unshift({
        label: `Paid in full (${inv.currency} ${inv.total})`,
        date: todayIso,
        method: 'Bank Transfer',
      } as typeof inv.events[number])

      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: `recorded full payment for ${inv.number} from`,
        target: inv.clientCompany,
        type: 'payment',
      })
    } else if (parsed.action === 'mark_sent') {
      inv.status = 'sent'
      inv.events.unshift({
        label: `Invoice marked as sent to ${inv.clientEmail}`,
        date: todayIso,
        method: '',
      } as typeof inv.events[number])
    } else if (parsed.action === 'cancel') {
      inv.status = 'cancelled'
      inv.events.unshift({
        label: `Invoice cancelled by ${ctx.user.name}`,
        date: todayIso,
        method: '',
      } as typeof inv.events[number])
    } else if (parsed.action === 'send_reminder') {
      inv.reminderSentAt = todayIso
      inv.events.unshift({
        label: `Payment reminder logged for ${inv.clientEmail}`,
        date: todayIso,
        method: '',
      } as typeof inv.events[number])
    }

    await inv.save()

    return ok({
      invoice: serializeInvoice(inv.toObject() as unknown as InvoiceDoc, { includeShareToken: true, todayIso }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'invoice')

    const inv = (await InvoiceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })) as InvoiceDoc | null
    if (!inv) throw new ApiError('Invoice not found.', 404)

    // Remove auto-synced Finance income records belonging to this invoice
    const txIds = (inv.payments || [])
      .map((p) => p.financeTransactionId)
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
    if (txIds.length > 0) {
      await FinanceTransactionModel.deleteMany({
        _id: { $in: txIds },
        workspaceId: ctx.workspace._id,
      })
    }

    await InvoiceModel.deleteOne({ _id: inv._id, workspaceId: ctx.workspace._id })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted invoice',
      target: `${inv.number} · ${inv.clientCompany}`,
      type: 'payment',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
