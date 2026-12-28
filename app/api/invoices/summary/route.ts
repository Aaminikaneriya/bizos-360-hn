import { roundMoney, type CurrencyCode } from '@/lib/invoices-data'
import { InvoiceModel, type InvoiceDoc } from '@/lib/models/invoice'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { MONTH_NAMES, serializeInvoice } from '@/lib/server/invoices'

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const yearParam = Number(searchParams.get('year'))
    const targetYear =
      Number.isFinite(yearParam) && yearParam >= 2020 && yearParam <= 2100
        ? yearParam
        : new Date().getUTCFullYear()
    const todayIso = new Date().toISOString().slice(0, 10)

    const raw = (await InvoiceModel.find({ workspaceId: ctx.workspace._id })
      .sort({ issueDate: -1, createdAt: -1 })
      .lean()) as unknown as InvoiceDoc[]

    const serialized = raw.map((inv) => serializeInvoice(inv, { todayIso }))

    let totalInvoiced = 0
    let totalPaid = 0
    let pendingAmount = 0
    let overdueAmount = 0
    let overdueCount = 0
    let draftCount = 0
    let paidCount = 0
    let partiallyPaidCount = 0

    const monthly = Array.from({ length: 12 }, (_, idx) => ({
      month: MONTH_NAMES[idx],
      billed: 0,
      collected: 0,
    }))

    const recentPayments: {
      id: string
      invoiceId: string
      invoiceNumber: string
      clientCompany: string
      currency: CurrencyCode
      amount: number
      date: string
      method: string
      reference: string
    }[] = []

    for (const inv of serialized) {
      if (inv.status === 'draft') {
        draftCount += 1
        continue
      }
      if (inv.status === 'cancelled') continue

      const total = Number(inv.total || 0)
      const paid = Number(inv.amountPaid || 0)
      const due = Number(inv.balanceDue || 0)

      totalInvoiced += total
      totalPaid += paid

      if (inv.status === 'paid') {
        paidCount += 1
      } else if (inv.status === 'partially_paid') {
        partiallyPaidCount += 1
        pendingAmount += due
      } else if (inv.status === 'overdue') {
        overdueCount += 1
        overdueAmount += due
      } else {
        pendingAmount += due
      }

      if (inv.issueDate?.startsWith(`${targetYear}-`)) {
        const m = Number(inv.issueDate.slice(5, 7)) - 1
        if (m >= 0 && m < 12) monthly[m].billed = roundMoney(monthly[m].billed + total)
      }

      if (inv.payments && inv.payments.length > 0) {
        for (const p of inv.payments) {
          recentPayments.push({
            id: p.id,
            invoiceId: inv.id,
            invoiceNumber: inv.number,
            clientCompany: inv.clientCompany,
            currency: inv.currency,
            amount: p.amount,
            date: p.date,
            method: p.method,
            reference: p.reference,
          })
          if (p.date?.startsWith(`${targetYear}-`)) {
            const pm = Number(p.date.slice(5, 7)) - 1
            if (pm >= 0 && pm < 12) monthly[pm].collected = roundMoney(monthly[pm].collected + p.amount)
          }
        }
      } else if (inv.status === 'paid' && (inv.paidDate || inv.issueDate)?.startsWith(`${targetYear}-`)) {
        const d = inv.paidDate || inv.issueDate
        const pm = Number(d.slice(5, 7)) - 1
        if (pm >= 0 && pm < 12) monthly[pm].collected = roundMoney(monthly[pm].collected + total)
      }
    }

    recentPayments.sort((a, b) => b.date.localeCompare(a.date))

    return ok({
      year: targetYear,
      summary: {
        totalInvoiced: roundMoney(totalInvoiced),
        totalPaid: roundMoney(totalPaid),
        pendingAmount: roundMoney(pendingAmount),
        overdueAmount: roundMoney(overdueAmount),
        overdueCount,
        draftCount,
        paidCount,
        partiallyPaidCount,
        collectionRate: totalInvoiced > 0 ? Math.round((totalPaid / totalInvoiced) * 100) : 0,
      },
      monthlyRevenue: monthly,
      recentPayments: recentPayments.slice(0, 12),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
