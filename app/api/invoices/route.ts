import { z } from 'zod'
import { ClientModel } from '@/lib/models/client'
import { InvoiceModel } from '@/lib/models/invoice'
import { logActivity } from '@/lib/server/activity'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const lineItemSchema = z.object({
  description: z.string().trim().min(1),
  quantity: z.number().min(1),
  unitPrice: z.number().min(0),
})

const createInvoiceSchema = z.object({
  clientCompany: z.string().trim().min(1),
  clientContact: z.string().trim().optional().default(''),
  clientEmail: z.string().trim().email().toLowerCase(),
  project: z.string().trim().optional().default('General Retainer'),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
  status: z.enum(['paid', 'pending', 'overdue', 'draft']).default('pending'),
  currency: z.enum(['USD', 'EUR', 'GBP']).default('USD'),
  taxRate: z.number().min(0).max(50).default(0),
  discountAmount: z.number().min(0).default(0),
  items: z.array(lineItemSchema).min(1, 'Add at least one line item.'),
  notes: z.string().trim().max(1000).optional().default(''),
})

function computeAmounts(items: { quantity: number; unitPrice: number }[], taxRate: number, discountAmount: number) {
  const subtotal = items.reduce((s, item) => s + item.quantity * item.unitPrice, 0)
  const discounted = Math.max(0, subtotal - discountAmount)
  const total = Math.round(discounted * (1 + taxRate / 100))
  return { subtotal, total }
}

function serializeInvoice(inv: Record<string, unknown> & { _id: { toString(): string } }) {
  return {
    id: inv._id.toString(),
    number: inv.number,
    clientCompany: inv.clientCompany,
    clientContact: inv.clientContact || '',
    clientEmail: inv.clientEmail,
    project: inv.projectName || 'General Retainer',
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    paidDate: inv.paidDate || undefined,
    status: inv.status,
    currency: inv.currency,
    taxRate: Number(inv.taxRate || 0),
    discountAmount: Number(inv.discountAmount || 0),
    subtotal: Number(inv.subtotal || 0),
    total: Number(inv.total || 0),
    items: Array.isArray(inv.items)
      ? inv.items.map((item: Record<string, unknown> & { _id?: { toString(): string } }) => ({
          id: item._id?.toString() || '',
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }))
      : [],
    notes: inv.notes || '',
    events: Array.isArray(inv.events)
      ? inv.events.map((ev: Record<string, unknown> & { _id?: { toString(): string } }) => ({
          id: ev._id?.toString() || '',
          label: ev.label,
          date: ev.date,
          method: ev.method || undefined,
        }))
      : [],
    reminderSentAt: inv.reminderSentAt || undefined,
  }
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim()
    const status = searchParams.get('status')
    const sort = searchParams.get('sort') || 'newest'

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (status && status !== 'all') filter.status = status
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ number: rx }, { clientCompany: rx }, { clientContact: rx }, { projectName: rx }]
    }

    const sortSpec: Record<string, 1 | -1> =
      sort === 'amount' ? { total: -1 } : sort === 'due' ? { dueDate: 1 } : { issueDate: -1, createdAt: -1 }

    const invoices = await InvoiceModel.find(filter).sort(sortSpec).lean()
    return ok({
      invoices: invoices.map((i) => serializeInvoice(i as unknown as Record<string, unknown> & { _id: { toString(): string } })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const parsed = createInvoiceSchema.parse(await request.json())

    const existingCount = await InvoiceModel.countDocuments({ workspaceId: ctx.workspace._id })
    let num = 2420 + existingCount
    while (await InvoiceModel.exists({ workspaceId: ctx.workspace._id, number: `INV-${num}` })) {
      num += 1
    }
    const number = `INV-${num}`

    const client = await ClientModel.findOne({ workspaceId: ctx.workspace._id, company: parsed.clientCompany })
    const { subtotal, total } = computeAmounts(parsed.items, parsed.taxRate, parsed.discountAmount)
    const todayIso = new Date().toISOString().slice(0, 10)

    const inv = await InvoiceModel.create({
      workspaceId: ctx.workspace._id,
      number,
      clientId: client?._id,
      clientCompany: parsed.clientCompany,
      clientContact: parsed.clientContact || client?.name || '',
      clientEmail: parsed.clientEmail,
      projectName: parsed.project,
      issueDate: parsed.issueDate,
      dueDate: parsed.dueDate,
      paidDate: parsed.status === 'paid' ? todayIso : '',
      status: parsed.status,
      currency: parsed.currency,
      taxRate: parsed.taxRate,
      discountAmount: parsed.discountAmount,
      subtotal,
      total,
      items: parsed.items,
      notes: parsed.notes,
      events: [{ label: `Invoice created by ${ctx.user.name}`, date: todayIso }],
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'issued invoice',
      target: `${number} · ${parsed.clientCompany}`,
      type: 'payment',
    })

    return created({
      invoice: serializeInvoice(inv.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
