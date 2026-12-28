import { InvoiceModel, type InvoiceDoc } from '@/lib/models/invoice'
import { WorkspaceModel } from '@/lib/models/workspace'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { serializeInvoice } from '@/lib/server/invoices'

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params
    if (!token || token.length < 16) {
      throw new ApiError('Invalid invoice share link.', 400)
    }

    const inv = (await InvoiceModel.findOne({ shareToken: token }).lean()) as unknown as InvoiceDoc | null
    if (!inv) {
      throw new ApiError('Invoice not found or share link has been revoked.', 404)
    }

    const ws = await WorkspaceModel.findById(inv.workspaceId)
      .select('name legalName address billingEmail taxId logoUrl')
      .lean()

    const serialized = serializeInvoice(inv, { includeShareToken: false })
    return ok({
      invoice: {
        ...serialized,
        // Never expose internal events or actor IDs on public client view
        events: [],
        payments: (serialized.payments || []).map((p) => ({
          id: p.id,
          amount: p.amount,
          date: p.date,
          method: p.method,
          reference: p.reference,
        })),
      },
      sender: {
        name: ws?.legalName || ws?.name || 'BizOS 360 Workspace',
        address: ws?.address || '',
        email: ws?.billingEmail || '',
        taxId: ws?.taxId || '',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
