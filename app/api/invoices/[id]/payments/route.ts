import { z } from 'zod'
import { paymentMethods, roundMoney } from '@/lib/invoices-data'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { InvoiceModel, type InvoiceDoc } from '@/lib/models/invoice'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification, getWorkspaceUserIdsByRoles } from '@/lib/server/notifications'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  recalculateInvoiceTotals,
  serializeInvoice,
  syncPaymentToFinance,
} from '@/lib/server/invoices'

const recordPaymentSchema = z.object({
  amount: z.number().min(0.01, 'Payment amount must be greater than zero.').max(100_000_000),
  date: z.string().regex(ISO_DATE_RE, 'Use YYYY-MM-DD date format.'),
  method: z.enum(paymentMethods).default('Bank Transfer'),
  reference: z.string().trim().min(2, 'Transaction reference is required to prevent duplicates.').max(100),
  notes: z.string().trim().max(500).optional().default(''),
})

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'invoice')
    const parsed = recordPaymentSchema.parse(await request.json())

    const inv = (await InvoiceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })) as InvoiceDoc | null
    if (!inv) throw new ApiError('Invoice not found.', 404)
    if (inv.status === 'cancelled') {
      throw new ApiError('Cannot record payments on a cancelled invoice.', 400)
    }

    // Prevent duplicate payment reference on the same invoice (case-insensitive)
    const refNorm = parsed.reference.trim().toLowerCase()
    const duplicate = (inv.payments || []).find(
      (p) => String(p.reference || '').trim().toLowerCase() === refNorm,
    )
    if (duplicate) {
      throw new ApiError(`Payment reference "${parsed.reference}" has already been recorded on ${inv.number}.`, 409)
    }

    const alreadyPaid = roundMoney((inv.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0))
    const remaining = roundMoney(Math.max(0, inv.total - alreadyPaid))
    if (remaining <= 0) {
      throw new ApiError('This invoice is already paid in full.', 400)
    }
    if (parsed.amount > remaining + 0.01) {
      throw new ApiError(
        `Payment exceeds remaining balance (${inv.currency} ${remaining}).`,
        400,
      )
    }

    const amount = roundMoney(Math.min(parsed.amount, remaining))
    const financeTransactionId = await syncPaymentToFinance({
      workspaceId: ctx.workspace._id,
      invoiceNumber: inv.number,
      clientCompany: inv.clientCompany,
      projectName: inv.projectName,
      currency: inv.currency,
      amount,
      date: parsed.date,
      method: parsed.method,
      externalReference: parsed.reference,
      notes: parsed.notes,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
    })

    inv.payments.push({
      amount,
      date: parsed.date,
      method: parsed.method,
      reference: parsed.reference,
      notes: parsed.notes,
      recordedById: ctx.user._id,
      recordedByName: ctx.user.name,
      financeTransactionId,
    } as typeof inv.payments[number])

    inv.events.unshift({
      label: `Payment recorded (${inv.currency} ${amount} · Ref: ${parsed.reference})`,
      date: parsed.date,
      method: parsed.method,
    } as typeof inv.events[number])

    const todayIso = new Date().toISOString().slice(0, 10)
    recalculateInvoiceTotals(inv, todayIso)
    if (inv.balanceDue <= 0) {
      inv.status = 'paid'
      inv.paidDate = parsed.date
    } else {
      inv.status = inv.dueDate < todayIso ? 'overdue' : 'partially_paid'
    }

    await inv.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action:
        inv.status === 'paid'
          ? `settled invoice ${inv.number} in full for`
          : `recorded partial payment (${inv.currency} ${amount}) on ${inv.number} for`,
      target: inv.clientCompany,
      type: 'payment',
    })

    const finRecipients = await getWorkspaceUserIdsByRoles(ctx.workspace._id, ['Owner', 'Admin'])
    void dispatchNotification({
      workspaceId: ctx.workspace._id,
      recipientUserIds: finRecipients,
      title: `Payment Recorded: ${inv.number}`,
      detail: `${inv.currency} ${amount} received from ${inv.clientCompany} (Ref: ${parsed.reference}). Status: ${inv.status}.`,
      href: '/invoices',
      category: 'finance',
      priority: 'normal',
      eventType: 'invoice_payment_recorded',
      sendEmail: true,
      dedupeKey: `inv-pay-${inv._id.toString()}-${parsed.reference}`,
      excludeUserId: ctx.user._id,
    })

    return created({
      invoice: serializeInvoice(inv.toObject() as unknown as InvoiceDoc, { includeShareToken: true, todayIso }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'invoice')
    const { searchParams } = new URL(request.url)
    const paymentId = searchParams.get('paymentId') || ''
    if (!paymentId) throw new ApiError('paymentId query parameter is required.', 400)
    assertValidObjectId(paymentId, 'payment')

    const inv = (await InvoiceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })) as InvoiceDoc | null
    if (!inv) throw new ApiError('Invoice not found.', 404)

    const target = inv.payments.find((p) => p._id.toString() === paymentId)
    if (!target) throw new ApiError('Payment entry not found.', 404)

    if (target.financeTransactionId) {
      await FinanceTransactionModel.deleteOne({
        _id: target.financeTransactionId,
        workspaceId: ctx.workspace._id,
      })
    }

    inv.payments = inv.payments.filter((p) => p._id.toString() !== paymentId)
    const todayIso = new Date().toISOString().slice(0, 10)
    inv.paidDate = ''
    inv.status = inv.payments.length > 0 ? 'partially_paid' : 'sent'
    recalculateInvoiceTotals(inv, todayIso)
    inv.events.unshift({
      label: `Payment reversed (${inv.currency} ${target.amount} · Ref: ${target.reference})`,
      date: todayIso,
      method: target.method,
    } as typeof inv.events[number])

    await inv.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: `reversed payment on ${inv.number} for`,
      target: inv.clientCompany,
      type: 'payment',
    })

    return ok({
      invoice: serializeInvoice(inv.toObject() as unknown as InvoiceDoc, { includeShareToken: true, todayIso }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
