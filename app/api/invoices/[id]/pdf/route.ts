import { NextResponse } from 'next/server'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { InvoiceModel } from '@/lib/models/invoice'
import { ApiError, handleApiError } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params

    const invoice = await InvoiceModel.findOne({ _id: id, workspaceId: ctx.workspace._id }).lean()
    if (!invoice) throw new ApiError('Invoice not found.', 404)

    const pdf = await PDFDocument.create()
    const page = pdf.addPage([595, 842])
    const fontRegular = await pdf.embedFont(StandardFonts.Helvetica)
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold)

    const green = rgb(0.137, 0.42, 0.314) // #236B50
    const dark = rgb(0.125, 0.16, 0.137) // #202923
    const muted = rgb(0.45, 0.49, 0.46)
    const lineColor = rgb(0.91, 0.93, 0.91)

    let y = 790
    page.drawText('BIZOS 360', { x: 48, y, size: 10, font: fontBold, color: green })
    page.drawText(ctx.workspace.legalName || ctx.workspace.name, { x: 48, y: y - 18, size: 16, font: fontBold, color: dark })
    if (ctx.workspace.address) {
      page.drawText(ctx.workspace.address, { x: 48, y: y - 34, size: 9, font: fontRegular, color: muted })
    }

    page.drawText(`INVOICE ${invoice.number}`, { x: 390, y, size: 16, font: fontBold, color: dark })
    page.drawText(`Status: ${invoice.status.toUpperCase()}`, { x: 390, y: y - 18, size: 10, font: fontBold, color: green })
    page.drawText(`Issued: ${invoice.issueDate}`, { x: 390, y: y - 34, size: 9, font: fontRegular, color: muted })
    page.drawText(`Due: ${invoice.dueDate}`, { x: 390, y: y - 48, size: 9, font: fontRegular, color: muted })

    y -= 86
    page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1, color: lineColor })

    y -= 24
    page.drawText('BILL TO', { x: 48, y, size: 9, font: fontBold, color: muted })
    page.drawText(invoice.clientCompany, { x: 48, y: y - 16, size: 12, font: fontBold, color: dark })
    page.drawText(`${invoice.clientContact || ''} · ${invoice.clientEmail}`, { x: 48, y: y - 32, size: 9, font: fontRegular, color: muted })
    page.drawText(`Project: ${invoice.projectName}`, { x: 48, y: y - 46, size: 9, font: fontRegular, color: muted })

    y -= 80
    page.drawRectangle({ x: 48, y: y - 6, width: 499, height: 24, color: rgb(0.95, 0.97, 0.95) })
    page.drawText('Description', { x: 56, y: y + 2, size: 9, font: fontBold, color: muted })
    page.drawText('Qty', { x: 360, y: y + 2, size: 9, font: fontBold, color: muted })
    page.drawText('Unit Price', { x: 410, y: y + 2, size: 9, font: fontBold, color: muted })
    page.drawText('Total', { x: 492, y: y + 2, size: 9, font: fontBold, color: muted })

    const fmt = (val: number) =>
      new Intl.NumberFormat('en-US', { style: 'currency', currency: invoice.currency || 'USD', maximumFractionDigits: 0 }).format(val)

    y -= 28
    for (const item of invoice.items) {
      page.drawText(String(item.description).slice(0, 56), { x: 56, y, size: 10, font: fontRegular, color: dark })
      page.drawText(String(item.quantity), { x: 364, y, size: 10, font: fontRegular, color: dark })
      page.drawText(fmt(item.unitPrice), { x: 410, y, size: 10, font: fontRegular, color: dark })
      page.drawText(fmt(item.quantity * item.unitPrice), { x: 492, y, size: 10, font: fontBold, color: dark })
      y -= 22
    }

    y -= 14
    page.drawLine({ start: { x: 340, y }, end: { x: 547, y }, thickness: 1, color: lineColor })
    y -= 20
    page.drawText('Subtotal:', { x: 370, y, size: 10, font: fontRegular, color: muted })
    page.drawText(fmt(invoice.subtotal || 0), { x: 492, y, size: 10, font: fontRegular, color: dark })

    if ((invoice.discountAmount || 0) > 0) {
      y -= 18
      page.drawText('Discount:', { x: 370, y, size: 10, font: fontRegular, color: muted })
      page.drawText(`-${fmt(invoice.discountAmount)}`, { x: 492, y, size: 10, font: fontRegular, color: dark })
    }

    y -= 18
    page.drawText(`Tax (${invoice.taxRate || 0}%):`, { x: 370, y, size: 10, font: fontRegular, color: muted })
    const taxAmt = Math.max(0, (invoice.total || 0) - Math.max(0, (invoice.subtotal || 0) - (invoice.discountAmount || 0)))
    page.drawText(fmt(taxAmt), { x: 492, y, size: 10, font: fontRegular, color: dark })

    y -= 24
    page.drawText('Total Due:', { x: 370, y, size: 12, font: fontBold, color: dark })
    page.drawText(fmt(invoice.total || 0), { x: 492, y, size: 12, font: fontBold, color: green })

    if (invoice.notes) {
      y -= 50
      page.drawText('Notes:', { x: 48, y, size: 9, font: fontBold, color: muted })
      page.drawText(String(invoice.notes).slice(0, 95), { x: 48, y: y - 16, size: 9, font: fontRegular, color: dark })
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
