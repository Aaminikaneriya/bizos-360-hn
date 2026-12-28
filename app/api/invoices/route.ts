import { z } from 'zod'
import { invoiceStatuses } from '@/lib/invoices-data'
import { ClientModel } from '@/lib/models/client'
import { InvoiceModel, type InvoiceDoc } from '@/lib/models/invoice'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification, getWorkspaceUserIdsByRoles } from '@/lib/server/notifications'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  generateNextInvoiceNumber,
  recalculateInvoiceTotals,
  serializeInvoice,
  syncPaymentToFinance,
} from '@/lib/server/invoices'

const lineItemSchema = z.object({
  description: z.string().trim().min(1, 'Line item description is required.').max(200),
  quantity: z.number().min(0.01, 'Quantity must be positive.').max(100_000),
  unitPrice: z.number().min(0, 'Unit price cannot be negative.').max(10_000_000),
  taxRate: z.number().min(0).max(50).optional().default(0),
})

const createInvoiceSchema = z.object({
  clientId: z.string().optional(),
  clientCompany: z.string().trim().min(1, 'Client company is required.').max(160),
  clientContact: z.string().trim().max(120).optional().default(''),
  clientEmail: z.string().trim().email('Valid billing email is required.').toLowerCase(),
  project: z.string().trim().max(160).optional().default('General Retainer'),
  issueDate: z.string().regex(ISO_DATE_RE, 'Issue date must be YYYY-MM-DD.'),
  dueDate: z.string().regex(ISO_DATE_RE, 'Due date must be YYYY-MM-DD.'),
  paymentTerms: z.string().trim().max(40).optional().default('Net 14'),
  status: z.enum(invoiceStatuses).default('draft'),
  currency: z.enum(['USD', 'EUR', 'GBP']).default('USD'),
  taxRate: z.number().min(0).max(50).default(0),
  discountAmount: z.number().min(0).max(10_000_000).default(0),
  items: z.array(lineItemSchema).min(1, 'Add at least one line item.'),
  notes: z.string().trim().max(1200).optional().default(''),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim()
    const status = searchParams.get('status')
    const clientId = searchParams.get('clientId')
    const sort = searchParams.get('sort') || 'newest'
    const todayIso = new Date().toISOString().slice(0, 10)

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (clientId) {
      filter.clientId = assertValidObjectId(clientId, 'client')
    }
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ number: rx }, { clientCompany: rx }, { clientContact: rx }, { projectName: rx }]
    }

    const sortSpec: Record<string, 1 | -1> =
      sort === 'amount' ? { total: -1 } : sort === 'due' ? { dueDate: 1 } : { issueDate: -1, createdAt: -1 }

    const raw = (await InvoiceModel.find(filter).sort(sortSpec).lean()) as unknown as InvoiceDoc[]
    let invoices = raw.map((inv) => serializeInvoice(inv, { includeShareToken: true, todayIso }))
    if (status && status !== 'all') {
      invoices = invoices.filter((i) => i.status === status)
    }

    return ok({ invoices })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const parsed = createInvoiceSchema.parse(await request.json())

    if (parsed.dueDate < parsed.issueDate) {
      throw new ApiError('Due date must be on or after the issue date.', 400)
    }

    let client = null
    if (parsed.clientId) {
      const clientObjId = assertValidObjectId(parsed.clientId, 'client')
      client = await ClientModel.findOne({ _id: clientObjId, workspaceId: ctx.workspace._id })
      if (!client) throw new ApiError('Client not found in this workspace.', 404)
    } else {
      client = await ClientModel.findOne({
        workspaceId: ctx.workspace._id,
        company: parsed.clientCompany,
      })
    }

    const number = await generateNextInvoiceNumber(ctx.workspace._id)
    const todayIso = new Date().toISOString().slice(0, 10)

    const inv = new InvoiceModel({
      workspaceId: ctx.workspace._id,
      number,
      clientId: client?._id,
      clientCompany: parsed.clientCompany,
      clientContact: parsed.clientContact || client?.name || '',
      clientEmail: parsed.clientEmail,
      projectName: parsed.project,
      issueDate: parsed.issueDate,
      dueDate: parsed.dueDate,
      paymentTerms: parsed.paymentTerms,
      paidDate: parsed.status === 'paid' ? todayIso : '',
      status: parsed.status,
      currency: parsed.currency,
      taxRate: parsed.taxRate,
      discountAmount: parsed.discountAmount,
      items: parsed.items,
      notes: parsed.notes,
      events: [{ label: `Invoice created by ${ctx.user.name}`, date: todayIso }],
    }) as InvoiceDoc

    recalculateInvoiceTotals(inv, todayIso)

    // If created directly as Paid, record a matching payment entry and sync to Finance
    if (parsed.status === 'paid' && inv.total > 0) {
      const txId = await syncPaymentToFinance({
        workspaceId: ctx.workspace._id,
        invoiceNumber: inv.number,
        clientCompany: inv.clientCompany,
        projectName: inv.projectName,
        currency: inv.currency,
        amount: inv.total,
        date: todayIso,
        method: 'Bank Transfer',
        externalReference: `INIT-${inv.number}`,
        notes: 'Recorded upon invoice creation',
        actorId: ctx.user._id,
        actorName: ctx.user.name,
      })
      inv.payments.push({
        amount: inv.total,
        date: todayIso,
        method: 'Bank Transfer',
        reference: `INIT-${inv.number}`,
        notes: 'Paid in full on creation',
        recordedById: ctx.user._id,
        recordedByName: ctx.user.name,
        financeTransactionId: txId,
      } as typeof inv.payments[number])
      inv.amountPaid = inv.total
      inv.balanceDue = 0
      inv.paidDate = todayIso
    }

    await inv.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'issued invoice',
      target: `${number} · ${parsed.clientCompany}`,
      type: 'payment',
    })

    const invRecipients = await getWorkspaceUserIdsByRoles(ctx.workspace._id, ['Owner', 'Admin'])
    void dispatchNotification({
      workspaceId: ctx.workspace._id,
      recipientUserIds: invRecipients,
      title: `New Invoice: ${number}`,
      detail: `${ctx.user.name} issued ${number} (${inv.currency} ${inv.total}) for ${parsed.clientCompany}. Due ${parsed.dueDate}.`,
      href: '/invoices',
      category: 'finance',
      priority: parsed.status === 'overdue' ? 'high' : 'normal',
      eventType: 'invoice_created',
      sendEmail: parsed.status !== 'draft',
      dedupeKey: `inv-created-${inv._id.toString()}`,
      excludeUserId: ctx.user._id,
    })

    return created({
      invoice: serializeInvoice(inv.toObject() as unknown as InvoiceDoc, { includeShareToken: true, todayIso }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
