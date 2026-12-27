import { PlatformPaymentModel } from '@/lib/models/platform-payment'
import { requireAdminAuth } from '@/lib/server/admin-auth'
import { handleApiError, ok } from '@/lib/server/api-response'

export async function GET(request: Request) {
  try {
    await requireAdminAuth()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const q = (searchParams.get('q') || '').trim().toLowerCase()

    const payments = await PlatformPaymentModel.find({}).sort({ createdAt: -1 }).lean()
    const mapped = payments.map((p) => ({
      id: p._id.toString(),
      reference: p.reference,
      workspaceName: p.workspaceName,
      customerEmail: p.customerEmail,
      planName: p.planName,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      method: p.method,
      paidAt: p.paidAt,
      invoiceNumber: p.invoiceNumber || undefined,
      invoiceItems: p.invoiceItems || [],
    }))

    const filtered = mapped.filter((p) => {
      if (status !== 'all' && p.status !== status) return false
      if (!q) return true
      return `${p.reference} ${p.workspaceName} ${p.customerEmail} ${p.planName} ${p.invoiceNumber ?? ''}`
        .toLowerCase()
        .includes(q)
    })

    return ok({ payments: filtered })
  } catch (err) {
    return handleApiError(err)
  }
}
