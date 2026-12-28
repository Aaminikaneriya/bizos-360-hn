import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { SalaryProfileModel } from '@/lib/models/salary-profile'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification } from '@/lib/server/notifications'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { ISO_DATE_RE, serializeSalaryProfile } from '@/lib/server/payroll'

const upsertSalarySchema = z.object({
  membershipId: z.string().min(1, 'Employee is required.'),
  payFrequency: z.enum(['monthly', 'weekly']).default('monthly'),
  currency: z.enum(['USD', 'EUR', 'GBP']).default('USD'),
  basicSalary: z.number().min(0, 'Basic salary cannot be negative.').max(10_000_000),
  allowances: z.number().min(0).max(10_000_000).default(0),
  defaultDeductions: z.number().min(0).max(10_000_000).default(0),
  taxRatePct: z.number().min(0).max(60).default(0),
  paymentMethod: z.enum(['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other']).default('Bank Transfer'),
  bankAccountLast4: z
    .string()
    .trim()
    .regex(/^(\d{0,4})$/, 'Only store the last 4 digits.')
    .optional()
    .default(''),
  effectiveDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')).default(''),
  notes: z.string().trim().max(600).optional().default(''),
})

export async function GET() {
  try {
    const ctx = await requireAuth()
    const isEmployee = ctx.membership.role === 'Employee'

    const memberFilter = isEmployee
      ? { _id: ctx.membership._id, workspaceId: ctx.workspace._id }
      : { workspaceId: ctx.workspace._id }

    const [members, profiles] = await Promise.all([
      MembershipModel.find(memberFilter).sort({ createdAt: 1 }).lean(),
      SalaryProfileModel.find(
        isEmployee
          ? { workspaceId: ctx.workspace._id, membershipId: ctx.membership._id }
          : { workspaceId: ctx.workspace._id },
      ).lean(),
    ])

    const profileByMember = new Map(profiles.map((p) => [p.membershipId.toString(), p]))

    return ok({
      salaries: members.map((m) => serializeSalaryProfile(m, profileByMember.get(m._id.toString()) ?? null)),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const parsed = upsertSalarySchema.parse(await request.json())
    const memberObjId = assertValidObjectId(parsed.membershipId, 'team member')

    const member = await MembershipModel.findOne({
      _id: memberObjId,
      workspaceId: ctx.workspace._id,
    }).lean()
    if (!member) {
      throw new ApiError('Employee not found in this workspace.', 404)
    }

    const profile = await SalaryProfileModel.findOneAndUpdate(
      { workspaceId: ctx.workspace._id, membershipId: memberObjId },
      {
        $set: {
          payFrequency: parsed.payFrequency,
          currency: parsed.currency,
          basicSalary: parsed.basicSalary,
          allowances: parsed.allowances,
          defaultDeductions: parsed.defaultDeductions,
          taxRatePct: parsed.taxRatePct,
          paymentMethod: parsed.paymentMethod,
          bankAccountLast4: parsed.bankAccountLast4,
          effectiveDate: parsed.effectiveDate || new Date().toISOString().slice(0, 10),
          notes: parsed.notes,
          updatedById: ctx.user._id,
        },
      },
      { upsert: true, new: true },
    ).lean()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'updated salary profile for',
      target: `${member.name} (${parsed.currency} ${parsed.basicSalary}/${parsed.payFrequency})`,
      type: 'team',
    })

    if (member.userId) {
      void dispatchNotification({
        workspaceId: ctx.workspace._id,
        recipientUserIds: [member.userId],
        title: 'Compensation Profile Updated',
        detail: `Your ${parsed.payFrequency} salary profile (${parsed.currency}) was updated by ${ctx.user.name}. Open Payroll to view details.`,
        href: '/payroll',
        category: 'payroll',
        priority: 'normal',
        eventType: 'salary_updated',
        sendEmail: true,
        excludeUserId: ctx.user._id,
      })
    }

    return ok({
      salary: serializeSalaryProfile(member, profile),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
