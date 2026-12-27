import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { PayrollRecordModel } from '@/lib/models/payroll-record'
import { SalaryProfileModel } from '@/lib/models/salary-profile'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  calculatePayrollTotals,
  generateNextPayslipNumber,
  serializePayrollRecord,
} from '@/lib/server/payroll'

const singleSchema = z
  .object({
    mode: z.literal('single').optional().default('single'),
    membershipId: z.string().min(1, 'Select an employee.'),
    periodType: z.enum(['monthly', 'weekly']),
    periodLabel: z.string().trim().min(2, 'Period label is required.').max(60),
    periodStart: z.string().regex(ISO_DATE_RE, 'Start date must be YYYY-MM-DD.'),
    periodEnd: z.string().regex(ISO_DATE_RE, 'End date must be YYYY-MM-DD.'),
    currency: z.enum(['USD', 'EUR', 'GBP']).default('USD'),
    basicSalary: z.number().min(0).max(10_000_000),
    allowances: z.number().min(0).max(10_000_000).default(0),
    bonuses: z.number().min(0).max(10_000_000).default(0),
    incentives: z.number().min(0).max(10_000_000).default(0),
    deductions: z.number().min(0).max(10_000_000).default(0),
    taxRatePct: z.number().min(0).max(60).default(0),
    paymentMethod: z.enum(['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other']).default('Bank Transfer'),
    notes: z.string().trim().max(1000).optional().default(''),
  })
  .refine((d) => d.periodEnd >= d.periodStart, {
    message: 'Period end date must be on or after start date.',
    path: ['periodEnd'],
  })

const batchSchema = z
  .object({
    mode: z.literal('batch'),
    periodType: z.enum(['monthly', 'weekly']),
    periodLabel: z.string().trim().min(2).max(60),
    periodStart: z.string().regex(ISO_DATE_RE),
    periodEnd: z.string().regex(ISO_DATE_RE),
    membershipIds: z.array(z.string()).optional(),
    bonuses: z.number().min(0).max(10_000_000).optional().default(0),
    incentives: z.number().min(0).max(10_000_000).optional().default(0),
    notes: z.string().trim().max(1000).optional().default(''),
  })
  .refine((d) => d.periodEnd >= d.periodStart, {
    message: 'Period end date must be on or after start date.',
    path: ['periodEnd'],
  })

function escapeCsvCell(value: unknown) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const isEmployee = ctx.membership.role === 'Employee'
    const { searchParams } = new URL(request.url)

    const periodType = searchParams.get('periodType')
    const approvalStatus = searchParams.get('approvalStatus')
    const paymentStatus = searchParams.get('paymentStatus')
    const membershipId = searchParams.get('membershipId')
    const q = (searchParams.get('q') || '').trim()
    const from = searchParams.get('from') || ''
    const to = searchParams.get('to') || ''
    const format = searchParams.get('format')

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (isEmployee) {
      filter.membershipId = ctx.membership._id
    } else if (membershipId && membershipId !== 'all') {
      filter.membershipId = assertValidObjectId(membershipId, 'employee')
    }

    if (periodType && ['monthly', 'weekly'].includes(periodType)) filter.periodType = periodType
    if (approvalStatus && ['draft', 'approved'].includes(approvalStatus)) filter.approvalStatus = approvalStatus
    if (paymentStatus && ['pending', 'paid', 'failed'].includes(paymentStatus)) filter.paymentStatus = paymentStatus
    if (from && ISO_DATE_RE.test(from)) {
      filter.periodStart = { ...(filter.periodStart as Record<string, string> | undefined), $gte: from }
    }
    if (to && ISO_DATE_RE.test(to)) {
      filter.periodEnd = { ...(filter.periodEnd as Record<string, string> | undefined), $lte: to }
    }
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [
        { payslipNumber: rx },
        { employeeName: rx },
        { employeeEmail: rx },
        { department: rx },
        { periodLabel: rx },
      ]
    }

    const docs = await PayrollRecordModel.find(filter).sort({ periodStart: -1, createdAt: -1 }).lean()

    if (format === 'csv') {
      const header = [
        'Payslip #',
        'Employee',
        'Department',
        'Period Type',
        'Period',
        'Currency',
        'Basic',
        'Allowances',
        'Bonuses',
        'Incentives',
        'Gross',
        'Deductions',
        'Tax (%)',
        'Tax Amount',
        'Net Salary',
        'Approval',
        'Payment Status',
        'Paid Date',
      ]
      const lines = [
        header.map(escapeCsvCell).join(','),
        ...docs.map((d) =>
          [
            d.payslipNumber,
            d.employeeName,
            d.department,
            d.periodType,
            d.periodLabel,
            d.currency,
            d.basicSalary,
            d.allowances,
            d.bonuses,
            d.incentives,
            d.grossSalary,
            d.deductions,
            d.taxRatePct,
            d.taxAmount,
            d.netSalary,
            d.approvalStatus,
            d.paymentStatus,
            d.paidDate || '',
          ]
            .map(escapeCsvCell)
            .join(','),
        ),
      ]
      return new Response(lines.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="bizos-payroll-report.csv"',
        },
      })
    }

    return ok({
      records: docs.map((d) => serializePayrollRecord(d)),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const rawBody = await request.json()

    if (rawBody?.mode === 'batch') {
      const parsed = batchSchema.parse(rawBody)
      const profileFilter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
      if (parsed.membershipIds && parsed.membershipIds.length > 0) {
        profileFilter.membershipId = {
          $in: parsed.membershipIds.map((id) => assertValidObjectId(id, 'employee')),
        }
      } else {
        profileFilter.payFrequency = parsed.periodType
      }

      const profiles = await SalaryProfileModel.find(profileFilter).lean()
      if (profiles.length === 0) {
        throw new ApiError(
          `No employees have configured ${parsed.periodType} salary profiles yet.`,
          400,
        )
      }

      const members = await MembershipModel.find({
        _id: { $in: profiles.map((p) => p.membershipId) },
        workspaceId: ctx.workspace._id,
      }).lean()
      const memberById = new Map(members.map((m) => [m._id.toString(), m]))

      const year = Number(parsed.periodEnd.slice(0, 4)) || new Date().getUTCFullYear()
      const createdRecords = []
      for (const profile of profiles) {
        const member = memberById.get(profile.membershipId.toString())
        if (!member) continue

        // Skip duplicate record for same employee & period window
        const exists = await PayrollRecordModel.exists({
          workspaceId: ctx.workspace._id,
          membershipId: member._id,
          periodStart: parsed.periodStart,
          periodEnd: parsed.periodEnd,
        })
        if (exists) continue

        const payslipNumber = await generateNextPayslipNumber(ctx.workspace._id, year)
        const totals = calculatePayrollTotals({
          basicSalary: profile.basicSalary,
          allowances: profile.allowances,
          bonuses: parsed.bonuses,
          incentives: parsed.incentives,
          deductions: profile.defaultDeductions,
          taxRatePct: profile.taxRatePct,
        })

        const doc = await PayrollRecordModel.create({
          workspaceId: ctx.workspace._id,
          membershipId: member._id,
          payslipNumber,
          employeeName: member.name,
          employeeEmail: member.email,
          employeeInitials: member.initials,
          department: member.department || 'Operations',
          jobTitle: member.jobTitle || 'Team Member',
          periodType: parsed.periodType,
          periodLabel: parsed.periodLabel,
          periodStart: parsed.periodStart,
          periodEnd: parsed.periodEnd,
          currency: profile.currency || 'USD',
          ...totals,
          approvalStatus: 'draft',
          paymentStatus: 'pending',
          paymentMethod: profile.paymentMethod || 'Bank Transfer',
          notes: parsed.notes,
          createdById: ctx.user._id,
          createdByName: ctx.user.name,
        })
        createdRecords.push(serializePayrollRecord(doc.toObject()))
      }

      if (createdRecords.length === 0) {
        throw new ApiError(
          'Payroll records already exist for the selected employees and period.',
          409,
        )
      }

      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: `generated ${createdRecords.length} payroll slips for`,
        target: parsed.periodLabel,
        type: 'payment',
      })

      return created({ records: createdRecords, count: createdRecords.length })
    }

    const parsed = singleSchema.parse(rawBody)
    const memberObjId = assertValidObjectId(parsed.membershipId, 'employee')
    const member = await MembershipModel.findOne({
      _id: memberObjId,
      workspaceId: ctx.workspace._id,
    }).lean()
    if (!member) {
      throw new ApiError('Employee not found in this workspace.', 404)
    }

    const year = Number(parsed.periodEnd.slice(0, 4)) || new Date().getUTCFullYear()
    const payslipNumber = await generateNextPayslipNumber(ctx.workspace._id, year)
    const totals = calculatePayrollTotals({
      basicSalary: parsed.basicSalary,
      allowances: parsed.allowances,
      bonuses: parsed.bonuses,
      incentives: parsed.incentives,
      deductions: parsed.deductions,
      taxRatePct: parsed.taxRatePct,
    })

    const doc = await PayrollRecordModel.create({
      workspaceId: ctx.workspace._id,
      membershipId: member._id,
      payslipNumber,
      employeeName: member.name,
      employeeEmail: member.email,
      employeeInitials: member.initials,
      department: member.department || 'Operations',
      jobTitle: member.jobTitle || 'Team Member',
      periodType: parsed.periodType,
      periodLabel: parsed.periodLabel,
      periodStart: parsed.periodStart,
      periodEnd: parsed.periodEnd,
      currency: parsed.currency,
      ...totals,
      approvalStatus: 'draft',
      paymentStatus: 'pending',
      paymentMethod: parsed.paymentMethod,
      notes: parsed.notes,
      createdById: ctx.user._id,
      createdByName: ctx.user.name,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created payroll slip',
      target: `${payslipNumber} · ${member.name} (${parsed.periodLabel})`,
      type: 'payment',
    })

    return created({ record: serializePayrollRecord(doc.toObject()) })
  } catch (err) {
    return handleApiError(err)
  }
}
