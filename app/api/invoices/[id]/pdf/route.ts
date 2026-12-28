import { NextResponse } from 'next/server'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { InvoiceModel, type InvoiceDoc } from '@/lib/models/invoice'
import { WorkspaceModel } from '@/lib/models/workspace'
import { ApiError, handleApiError } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { serializeInvoice } from '@/lib/server/invoices'

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    let raw: InvoiceDoc | null = null
    let senderName = 'BizOS 360 Workspace'
    let senderAddress = ''
    let senderEmail = ''

    if (token) {
      if (token.length < 16) throw new ApiError('Invalid share token.', 400)
      raw = (await InvoiceModel.findOne({ shareToken: token }).lean()) as unknown as InvoiceDoc | null
      if (!raw) throw new ApiError('Invoice not found or link revoked.', 404)
      const ws = await WorkspaceModel.findById(raw.workspaceId)
        .select('name legalName address billingEmail')
        .lean()
      senderName = ws?.legalName || ws?.name || senderName
      senderAddress = ws?.address || ''
      senderEmail = ws?.billingEmail || ''
    } else {
      const ctx = await requireAuth()
      const objId = assertValidObjectId(id, 'invoice')
      raw = (await InvoiceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id }).lean()) as unknown as InvoiceDoc | null
      if (!raw) throw new ApiError('Invoice not found.', 404)
      senderName = ctx.workspace.legalName || ctx.workspace.name
      senderAddress = ctx.workspace.address || ''
      senderEmail = ctx.workspace.billingEmail || ''
    }

    const invoice = serializeInvoice(raw, { includeShareToken: false })
    const pdf = await PDFDocument.create()
    const page = pdf.addPage([595, 842])
    const fontRegular = await pdf.embedFont(StandardFonts.Helvetica)
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold)

    const green = rgb(0.137, 0.42, 0.314) // #236B50
    const dark = rgb(0.125, 0.16, 0.137) // #202923
    const muted = rgb(0.45, 0.49, 0.46)
    const lineColor = rgb(0.91, 0.93, 0.91)

    const fmt = (val: number) =>
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: invoice.currency || 'USD',
        maximumFractionDigits: 2,
      }).format(val)

    let y = 790
    page.drawText('BIZOS 360', { x: 48, y, size: 10, font: fontBold, color: green })
    page.drawText(senderName, { x: 48, y: y - 18, size: 16, font: fontBold, color: dark })
    if (senderAddress) page.drawText(senderAddress.slice(0, 62), { x: 48, y: y - 34, size: 9, font: fontRegular, color: muted })
    if (senderEmail) page.drawText(senderEmail, { x: 48, y: y - 47, size: 9, font: fontRegular, color: muted })

    page.drawText(`INVOICE ${invoice.number}`, { x: 380, y, size: 15, font: fontBold, color: dark })
    page.drawText(`Status: ${invoice.status.replace('_', ' ').toUpperCase()}`, { x: 380, y: y - 18, size: 9, font: fontBold, color: green })
    page.drawText(`Issued: ${invoice.issueDate}`, { x: 380, y: y - 32, size: 9, font: fontRegular, color: muted })
    page.drawText(`Due: ${invoice.dueDate} (${invoice.paymentTerms || 'Net 14'})`, { x: 380, y: y - 45, size: 9, font: fontRegular, color: muted })

    y -= 86
    page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1, color: lineColor })

    y -= 24
    page.drawText('BILL TO', { x: 48, y, size: 9, font: fontBold, color: muted })
    page.drawText(invoice.clientCompany, { x: 48, y: y - 16, size: 12, font: fontBold, color: dark })
    page.drawText(`${invoice.clientContact ? `${invoice.clientContact} · ` : ''}${invoice.clientEmail}`, { x: 48, y: y - 31, size: 9, font: fontRegular, color: muted })
    page.drawText(`Project: ${invoice.project}`, { x: 48, y: y - 45, size: 9, font: fontRegular, color: muted })

    y -= 78
    page.drawRectangle({ x: 48, y: y - 6, width: 499, height: 24, color: rgb(0.95, 0.97, 0.95) })
    page.drawText('Description', { x: 56, y: y + 2, size: 9, font: fontBold, color: muted })
    page.drawText('Qty', { x: 315, y: y + 2, size: 9, font: fontBold, color: muted })
    page.drawText('Unit', { x: 360, y: y + 2, size: 9, font: fontBold, color: muted })
    page.drawText('Tax', { x: 432, y: y + 2, size: 9, font: fontBold, color: muted })
    page.drawText('Amount', { x: 486, y: y + 2, size: 9, font: fontBold, color: muted })

    y -= 28
    for (const item of invoice.items) {
      page.drawText(String(item.description).slice(0, 48), { x: 56, y, size: 9.5, font: fontRegular, color: dark })
      page.drawText(String(item.quantity), { x: 318, y, size: 9.5, font: fontRegular, color: dark })
      page.drawText(fmt(item.unitPrice), { x: 360, y, size: 9.5, font: fontRegular, color: dark })
      page.drawText(`${item.taxRate || 0}%`, { x: 432, y, size: 9.5, font: fontRegular, color: muted })
      page.drawText(fmt(item.quantity * item.unitPrice), { x: 486, y, size: 9.5, font: fontBold, color: dark })
      y -= 20
      if (y < 140) break
    }

    y -= 10
    page.drawLine({ start: { x: 340, y }, end: { x: 547, y }, thickness: 1, color: lineColor })
    y -= 18
    page.drawText('Subtotal:', { x: 360, y, size: 9.5, font: fontRegular, color: muted })
    page.drawText(fmt(invoice.subtotal || 0), { x: 480, y, size: 9.5, font: fontRegular, color: dark })

    if ((invoice.discountAmount || 0) > 0) {
      y -= 16
      page.drawText('Discount:', { x: 360, y, size: 9.5, font: fontRegular, color: muted })
      page.drawText(`-${fmt(invoice.discountAmount || 0)}`, { x: 480, y, size: 9.5, font: fontRegular, color: dark })
    }

    y -= 16
    page.drawText('Tax:', { x: 360, y, size: 9.5, font: fontRegular, color: muted })
    page.drawText(fmt(invoice.taxAmount || 0), { x: 480, y, size: 9.5, font: fontRegular, color: dark })

    y -= 20
    page.drawText('Invoice Total:', { x: 360, y, size: 11, font: fontBold, color: dark })
    page.drawText(fmt(invoice.total || 0), { x: 480, y, size: 11, font: fontBold, color: dark })

    if ((invoice.amountPaid || 0) > 0) {
      y -= 16
      page.drawText('Amount Paid:', { x: 360, y, size: 9.5, font: fontRegular, color: green })
      page.drawText(`-${fmt(invoice.amountPaid || 0)}`, { x: 480, y, size: 9.5, font: fontBold, color: green })
    }

    y -= 20
    page.drawText('Balance Due:', { x: 360, y, size: 11.5, font: fontBold, color: dark })
    page.drawText(fmt(invoice.balanceDue ?? invoice.total ?? 0), { x: 480, y, size: 11.5, font: fontBold, color: green })

    if (invoice.payments && invoice.payments.length > 0 && y > 180) {
      y -= 36
      page.drawText('PAYMENT HISTORY', { x: 48, y, size: 9, font: fontBold, color: muted })
      y -= 16
      for (const p of invoice.payments.slice(0, 6)) {
        page.drawText(`${p.date} · ${p.method} · Ref: ${p.reference || '—'}`, { x: 48, y, size: 9, font: fontRegular, color: dark })
        page.drawText(fmt(p.amount), { x: 480, y, size: 9, font: fontBold, color: green })
        y -= 15
      }
    }

    if (invoice.notes && y > 90) {
      y -= 26
      page.drawText('NOTES / PAYMENT INSTRUCTIONS', { x: 48, y, size: 9, font: fontBold, color: muted })
      page.drawText(String(invoice.notes).slice(0, 100), { x: 48, y: y - 14, size: 9, font: fontRegular, color: dark })
    }

    const bytes = await pdf.save()
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${invoice.number}.pdf"`,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
