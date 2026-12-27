import { NextResponse } from 'next/server'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { PayrollRecordModel } from '@/lib/models/payroll-record'
import { ApiError, handleApiError } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'payroll record')

    const record = await PayrollRecordModel.findOne({ _id: objId, workspaceId: ctx.workspace._id }).lean()
    if (!record) throw new ApiError('Payroll record not found.', 404)

    if (
      ctx.membership.role === 'Employee' &&
      record.membershipId.toString() !== ctx.membership._id.toString()
    ) {
      throw new ApiError('You can only download your own payslips.', 403)
    }

    const pdf = await PDFDocument.create()
    const page = pdf.addPage([595, 842])
    const fontRegular = await pdf.embedFont(StandardFonts.Helvetica)
    const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold)

    const green = rgb(0.137, 0.42, 0.314) // #236B50
    const softGreen = rgb(0.918, 0.957, 0.933) // #EAF4EE
    const dark = rgb(0.125, 0.16, 0.137) // #202923
    const muted = rgb(0.45, 0.49, 0.46) // #737D76
    const lineColor = rgb(0.91, 0.93, 0.91) // #E8EDE9

    const fmt = (val: number) =>
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: record.currency || 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(val || 0)

    let y = 790
    page.drawText('BIZOS 360 · PAYSLIP', { x: 48, y, size: 10, font: fontBold, color: green })
    page.drawText(ctx.workspace.legalName || ctx.workspace.name, {
      x: 48,
      y: y - 18,
      size: 16,
      font: fontBold,
      color: dark,
    })
    if (ctx.workspace.address) {
      page.drawText(ctx.workspace.address.slice(0, 68), {
        x: 48,
        y: y - 34,
        size: 9,
        font: fontRegular,
        color: muted,
      })
    }

    page.drawText(record.payslipNumber, { x: 400, y, size: 15, font: fontBold, color: dark })
    page.drawText(`Payment: ${record.paymentStatus.toUpperCase()}`, {
      x: 400,
      y: y - 18,
      size: 10,
      font: fontBold,
      color: record.paymentStatus === 'paid' ? green : dark,
    })
    page.drawText(`Approval: ${record.approvalStatus.toUpperCase()}`, {
      x: 400,
      y: y - 34,
      size: 9,
      font: fontRegular,
      color: muted,
    })
    page.drawText(`Period: ${record.periodLabel}`, {
      x: 400,
      y: y - 48,
      size: 9,
      font: fontRegular,
      color: muted,
    })

    y -= 78
    page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1, color: lineColor })

    y -= 24
    page.drawText('EMPLOYEE DETAILS', { x: 48, y, size: 9, font: fontBold, color: muted })
    page.drawText('PAY PERIOD', { x: 350, y, size: 9, font: fontBold, color: muted })

    page.drawText(record.employeeName, { x: 48, y: y - 18, size: 12, font: fontBold, color: dark })
    page.drawText(`${record.jobTitle} · ${record.department}`, {
      x: 48,
      y: y - 34,
      size: 9.5,
      font: fontRegular,
      color: muted,
    })
    page.drawText(record.employeeEmail, { x: 48, y: y - 48, size: 9, font: fontRegular, color: muted })

    page.drawText(`${record.periodStart} to ${record.periodEnd}`, {
      x: 350,
      y: y - 18,
      size: 10,
      font: fontBold,
      color: dark,
    })
    page.drawText(`Frequency: ${record.periodType.toUpperCase()}`, {
      x: 350,
      y: y - 34,
      size: 9,
      font: fontRegular,
      color: muted,
    })
    page.drawText(
      `Method: ${record.paymentMethod}${record.paidDate ? ` · Paid ${record.paidDate}` : ''}`,
      { x: 350, y: y - 48, size: 9, font: fontRegular, color: muted },
    )

    // Earnings Table
    y -= 86
    page.drawRectangle({ x: 48, y: y - 6, width: 499, height: 24, color: softGreen })
    page.drawText('EARNINGS', { x: 58, y: y + 2, size: 9, font: fontBold, color: green })
    page.drawText('AMOUNT', { x: 472, y: y + 2, size: 9, font: fontBold, color: green })

    const earningsRows: [string, number][] = [
      ['Basic Salary', record.basicSalary],
      ['Allowances', record.allowances],
      ['Bonuses', record.bonuses],
      ['Incentives', record.incentives],
    ]
    y -= 28
    for (const [label, amt] of earningsRows) {
      page.drawText(label, { x: 58, y, size: 10, font: fontRegular, color: dark })
      page.drawText(fmt(amt), { x: 460, y, size: 10, font: fontRegular, color: dark })
      y -= 20
    }
    page.drawLine({ start: { x: 48, y: y + 8 }, end: { x: 547, y: y + 8 }, thickness: 0.75, color: lineColor })
    page.drawText('Gross Earnings', { x: 58, y: y - 8, size: 10.5, font: fontBold, color: dark })
    page.drawText(fmt(record.grossSalary), { x: 460, y: y - 8, size: 10.5, font: fontBold, color: dark })

    // Deductions Table
    y -= 44
    page.drawRectangle({ x: 48, y: y - 6, width: 499, height: 24, color: rgb(0.96, 0.97, 0.96) })
    page.drawText('DEDUCTIONS & TAXES', { x: 58, y: y + 2, size: 9, font: fontBold, color: muted })
    page.drawText('AMOUNT', { x: 472, y: y + 2, size: 9, font: fontBold, color: muted })

    y -= 28
    page.drawText('Standard / Other Deductions', { x: 58, y, size: 10, font: fontRegular, color: dark })
    page.drawText(`-${fmt(record.deductions)}`, { x: 454, y, size: 10, font: fontRegular, color: dark })
    y -= 20
    page.drawText(`Income Tax (${record.taxRatePct || 0}%)`, { x: 58, y, size: 10, font: fontRegular, color: dark })
    page.drawText(`-${fmt(record.taxAmount)}`, { x: 454, y, size: 10, font: fontRegular, color: dark })
    y -= 12
    page.drawLine({ start: { x: 48, y: y + 4 }, end: { x: 547, y: y + 4 }, thickness: 0.75, color: lineColor })
    page.drawText('Total Deductions', { x: 58, y: y - 12, size: 10.5, font: fontBold, color: dark })
    page.drawText(`-${fmt(record.totalDeductions)}`, { x: 454, y: y - 12, size: 10.5, font: fontBold, color: dark })

    // Net Salary highlight box
    y -= 66
    page.drawRectangle({ x: 48, y: y - 10, width: 499, height: 48, color: softGreen })
    page.drawText('NET PAY', { x: 64, y: y + 10, size: 12, font: fontBold, color: green })
    page.drawText(fmt(record.netSalary), { x: 420, y: y + 8, size: 18, font: fontBold, color: green })

    // Approval & notes footer
    y -= 44
    if (record.approvedByName) {
      page.drawText(`Approved by: ${record.approvedByName}${record.approvedAt ? ` on ${record.approvedAt}` : ''}`, {
        x: 48,
        y,
        size: 9,
        font: fontRegular,
        color: muted,
      })
      y -= 16
    }
    if (record.paymentReference) {
      page.drawText(`Payment Reference: ${record.paymentReference}`, {
        x: 48,
        y,
        size: 9,
        font: fontRegular,
        color: muted,
      })
      y -= 16
    }
    if (record.notes) {
      page.drawText(`Notes: ${String(record.notes).slice(0, 90)}`, {
        x: 48,
        y,
        size: 9,
        font: fontRegular,
        color: dark,
      })
    }

    page.drawText('Generated by BizOS 360 Payroll · Confidential Employee Statement', {
      x: 48,
      y: 42,
      size: 8.5,
      font: fontRegular,
      color: muted,
    })

    const bytes = await pdf.save()
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${record.payslipNumber}.pdf"`,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
