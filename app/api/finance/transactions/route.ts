import { z } from 'zod'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { ProjectModel } from '@/lib/models/project'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { ISO_DATE_RE, serializeTransaction } from '@/lib/server/finance'

const createTxSchema = z.object({
  type: z.enum(['income', 'expense']),
  title: z.string().trim().min(2, 'Title is required.').max(160),
  category: z.string().trim().min(1, 'Category is required.').max(80),
  amount: z.number().positive('Amount must be greater than zero.').max(100_000_000),
  currency: z.enum(['USD', 'EUR', 'GBP']).default('USD'),
  date: z.string().regex(ISO_DATE_RE, 'Date must be YYYY-MM-DD.'),
  status: z.enum(['completed', 'pending', 'cancelled']).default('completed'),
  paymentMethod: z.enum(['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other']).default('Bank Transfer'),
  vendorOrClient: z.string().trim().max(140).optional().default(''),
  reference: z.string().trim().max(80).optional().default(''),
  projectId: z.string().optional(),
  notes: z.string().trim().max(1500).optional().default(''),
})

function escapeCsvCell(value: unknown) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')
    const category = searchParams.get('category')
    const status = searchParams.get('status')
    const q = (searchParams.get('q') || '').trim()
    const from = searchParams.get('from') || ''
    const to = searchParams.get('to') || ''
    const sort = searchParams.get('sort') || 'newest'
    const format = searchParams.get('format')

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (type && ['income', 'expense'].includes(type)) filter.type = type
    if (category && category !== 'all') filter.category = category
    if (status && ['completed', 'pending', 'cancelled'].includes(status)) filter.status = status
    if (from && ISO_DATE_RE.test(from)) {
      filter.date = { ...(filter.date as Record<string, string> | undefined), $gte: from }
    }
    if (to && ISO_DATE_RE.test(to)) {
      filter.date = { ...(filter.date as Record<string, string> | undefined), $lte: to }
    }
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [
        { title: rx },
        { category: rx },
        { vendorOrClient: rx },
        { reference: rx },
        { projectName: rx },
        { notes: rx },
      ]
    }

    const sortSpec: Record<string, 1 | -1> =
      sort === 'oldest'
        ? { date: 1, createdAt: 1 }
        : sort === 'amount_desc'
          ? { amount: -1, date: -1 }
          : sort === 'amount_asc'
            ? { amount: 1, date: -1 }
            : { date: -1, createdAt: -1 }

    const rows = await FinanceTransactionModel.find(filter).sort(sortSpec).lean()

    if (format === 'csv') {
      const header = ['Date', 'Type', 'Title', 'Category', 'Amount', 'Currency', 'Status', 'Method', 'Counterparty', 'Reference', 'Project']
      const csvLines = [
        header.map(escapeCsvCell).join(','),
        ...rows.map((r) =>
          [
            r.date,
            r.type,
            r.title,
            r.category,
            r.amount,
            r.currency,
            r.status,
            r.paymentMethod,
            r.vendorOrClient,
            r.reference,
            r.projectName,
          ]
            .map(escapeCsvCell)
            .join(','),
        ),
      ]
      return new Response(csvLines.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="bizos-finance-ledger.csv"',
        },
      })
    }

    return ok({
      transactions: rows.map((r) => serializeTransaction(r)),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const parsed = createTxSchema.parse(await request.json())

    let projectId = undefined
    let projectName = ''
    if (parsed.projectId) {
      const projObjId = assertValidObjectId(parsed.projectId, 'project')
      const project = await ProjectModel.findOne({ _id: projObjId, workspaceId: ctx.workspace._id })
        .select('name')
        .lean()
      if (!project) throw new ApiError('Referenced project does not exist in this workspace.', 404)
      projectId = projObjId
      projectName = project.name
    }

    const doc = await FinanceTransactionModel.create({
      workspaceId: ctx.workspace._id,
      type: parsed.type,
      title: parsed.title,
      category: parsed.category,
      amount: parsed.amount,
      currency: parsed.currency,
      date: parsed.date,
      status: parsed.status,
      paymentMethod: parsed.paymentMethod,
      vendorOrClient: parsed.vendorOrClient,
      reference: parsed.reference,
      projectId,
      projectName,
      notes: parsed.notes,
      createdById: ctx.user._id,
      createdByName: ctx.user.name,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: parsed.type === 'income' ? 'recorded income' : 'recorded expense',
      target: `${parsed.title} (${parsed.currency} ${parsed.amount})`,
      type: 'payment',
    })

    return created({
      transaction: serializeTransaction(doc.toObject()),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
