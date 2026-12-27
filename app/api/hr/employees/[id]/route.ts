import { z } from 'zod'
import { EMPLOYMENT_TYPES, HR_STATUSES, WORK_MODES } from '@/lib/hr-data'
import { AttendanceModel } from '@/lib/models/attendance'
import { EmployeeProfileModel } from '@/lib/models/employee-profile'
import { MembershipModel } from '@/lib/models/membership'
import { PayrollRecordModel } from '@/lib/models/payroll-record'
import { SalaryProfileModel } from '@/lib/models/salary-profile'
import { calculatePayrollTotals } from '@/lib/payroll-data'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { makeInitials, requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  computeLeaveBalances,
  ensureEmployeeProfile,
  getHrPermissions,
  normalizeHrStatus,
  serializeChecklist,
  serializeDocuments,
  serializeReviews,
} from '@/lib/server/hr'

const patchEmployeeSchema = z.object({
  // Safe personal fields (Employee can update own)
  phone: z.string().trim().max(40).optional(),
  location: z.string().trim().max(80).optional(),
  timezone: z.string().trim().max(40).optional(),
  personalEmail: z.string().trim().email().optional().or(z.literal('')),
  dateOfBirth: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')),
  gender: z.enum(['', 'Male', 'Female', 'Non-binary', 'Prefer not to say']).optional(),
  nationality: z.string().trim().max(80).optional(),
  address: z.string().trim().max(300).optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactPhone: z.string().trim().max(40).optional(),
  emergencyContactRelation: z.string().trim().max(60).optional(),
  // HR / CEO fields
  name: z.string().trim().min(2).max(120).optional(),
  employeeCode: z.string().trim().min(2).max(30).optional(),
  designation: z.string().trim().min(2).max(100).optional(),
  department: z.string().trim().min(2).max(80).optional(),
  workspaceRole: z.enum(['Admin', 'Manager', 'Employee']).optional(),
  hrAccess: z.boolean().optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  workMode: z.enum(WORK_MODES).optional(),
  status: z.enum(HR_STATUSES).optional(),
  joiningDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')),
  resignationDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')),
  probationEndDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')),
  reportingManagerId: z.string().optional().or(z.literal('')),
  capacityHours: z.number().min(1).max(80).optional(),
  allocatedHours: z.number().min(0).max(80).optional(),
  billableRate: z.number().min(0).optional(),
  skills: z.array(z.string()).optional(),
  leaveAllowance: z
    .object({
      annual: z.number().min(0).max(365),
      sick: z.number().min(0).max(365),
      personal: z.number().min(0).max(365),
      parental: z.number().min(0).max(365),
    })
    .optional(),
  hrNotes: z.string().trim().max(2000).optional(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    const { id } = await context.params
    const memberObjId = assertValidObjectId(id, 'employee')
    const isSelf = memberObjId.toString() === ctx.membership._id.toString()

    if (!perms.canViewAll && !isSelf) {
      throw new ApiError('You can only view your own employee profile.', 403)
    }

    const member = await MembershipModel.findOne({
      _id: memberObjId,
      workspaceId: ctx.workspace._id,
    }).lean()
    if (!member) throw new ApiError('Employee not found in this workspace.', 404)

    const profile = await ensureEmployeeProfile(ctx.workspace._id, member)
    const canSeeComp = perms.canManageComp || isSelf
    const year = new Date().getUTCFullYear()
    const monthPrefix = new Date().toISOString().slice(0, 7)

    const [managerDoc, attendanceRows, salaryDoc, payslips] = await Promise.all([
      profile.reportingManagerId
        ? MembershipModel.findOne({ _id: profile.reportingManagerId, workspaceId: ctx.workspace._id })
            .select('name')
            .lean()
        : Promise.resolve(null),
      AttendanceModel.find({
        workspaceId: ctx.workspace._id,
        membershipId: member._id,
      })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      canSeeComp
        ? SalaryProfileModel.findOne({ workspaceId: ctx.workspace._id, membershipId: member._id }).lean()
        : Promise.resolve(null),
      canSeeComp
        ? PayrollRecordModel.find({ workspaceId: ctx.workspace._id, membershipId: member._id })
            .sort({ periodStart: -1, createdAt: -1 })
            .limit(12)
            .lean()
        : Promise.resolve([]),
    ])

    const leaves = attendanceRows.filter((r) => r.kind === 'leave')
    const shifts = attendanceRows.filter((r) => r.kind === 'shift')
    const monthShifts = shifts.filter((s) => String(s.date || '').startsWith(monthPrefix))
    const totalMins = monthShifts.reduce((sum, s) => sum + Number(s.workingMinutes || 0), 0)

    const leaveBalances = computeLeaveBalances(profile.leaveAllowance, leaves, year)

    let compProfile = null
    if (canSeeComp && salaryDoc) {
      const calc = calculatePayrollTotals({
        basicSalary: Number(salaryDoc.basicSalary || 0),
        allowances: Number(salaryDoc.allowances || 0),
        deductions: Number(salaryDoc.defaultDeductions || 0),
        taxRatePct: Number(salaryDoc.taxRatePct || 0),
      })
      compProfile = {
        configured: true,
        payFrequency: (salaryDoc.payFrequency === 'weekly' ? 'weekly' : 'monthly') as 'monthly' | 'weekly',
        currency: (['USD', 'EUR', 'GBP'].includes(String(salaryDoc.currency))
          ? salaryDoc.currency
          : 'USD') as 'USD' | 'EUR' | 'GBP',
        basicSalary: Number(salaryDoc.basicSalary || 0),
        allowances: Number(salaryDoc.allowances || 0),
        defaultDeductions: Number(salaryDoc.defaultDeductions || 0),
        taxRatePct: Number(salaryDoc.taxRatePct || 0),
        paymentMethod: String(salaryDoc.paymentMethod || 'Bank Transfer'),
        bankAccountLast4: String(salaryDoc.bankAccountLast4 || ''),
        effectiveDate: String(salaryDoc.effectiveDate || ''),
        estimatedNet: calc.netSalary,
      }
    }

    return ok({
      permissions: perms,
      isSelf,
      employee: {
        membershipId: member._id.toString(),
        userId: member.userId?.toString() || '',
        employeeCode: profile.employeeCode,
        name: member.name,
        email: member.email,
        initials: member.initials,
        workspaceRole: member.role,
        hrAccess: Boolean((member as { hrAccess?: boolean }).hrAccess),
        designation: member.jobTitle || 'Team Member',
        department: member.department || 'Operations',
        phone: member.phone || '',
        location: member.location || 'Remote',
        timezone: member.timezone || 'UTC',
        status: normalizeHrStatus(member.status),
        capacityHours: Number(member.capacityHours || 40),
        allocatedHours: Number(member.allocatedHours || 0),
        billableRate: Number(member.billableRate || 0),
        skills: member.skills || [],
        joinedAt: member.joinedAt ? new Date(member.joinedAt).toISOString().slice(0, 10) : '',
        employmentType: profile.employmentType,
        workMode: profile.workMode,
        joiningDate: profile.joiningDate || '',
        resignationDate: profile.resignationDate || '',
        probationEndDate: profile.probationEndDate || '',
        reportingManagerId: profile.reportingManagerId ? profile.reportingManagerId.toString() : '',
        reportingManagerName: managerDoc?.name || '',
        personalEmail: profile.personalEmail || '',
        dateOfBirth: profile.dateOfBirth || '',
        gender: profile.gender || '',
        nationality: profile.nationality || '',
        address: profile.address || '',
        emergencyContactName: profile.emergencyContactName || '',
        emergencyContactPhone: profile.emergencyContactPhone || '',
        emergencyContactRelation: profile.emergencyContactRelation || '',
        leaveAllowance: profile.leaveAllowance,
        documents: serializeDocuments(profile.documents),
        onboardingChecklist: serializeChecklist(profile.onboardingChecklist),
        offboardingChecklist: serializeChecklist(profile.offboardingChecklist),
        performanceReviews: serializeReviews(profile.performanceReviews),
        hrNotes: perms.canManageHr ? profile.hrNotes || '' : '',
      },
      leaveBalances,
      leaveHistory: leaves.map((l) => ({
        id: l._id.toString(),
        type: l.leaveType || 'Annual',
        startDate: l.startDate || '',
        endDate: l.endDate || '',
        days: Number(l.days || 1),
        reason: l.reason || '',
        status: (l.leaveStatus || 'pending') as 'pending' | 'approved' | 'declined',
        submittedAt: l.createdAt ? new Date(l.createdAt).toISOString().slice(0, 10) : '',
      })),
      attendanceSummary: {
        monthPrefix,
        daysLogged: monthShifts.length,
        totalHours: Number((totalMins / 60).toFixed(1)),
        recentShifts: shifts.slice(0, 14).map((s) => ({
          id: s._id.toString(),
          date: s.date || '',
          mode: s.mode || 'In Office',
          checkInAt: s.checkInAt || '',
          checkOutAt: s.checkOutAt || '',
          workingMinutes: Number(s.workingMinutes || 0),
          location: s.location || '',
        })),
      },
      compensation: {
        visible: canSeeComp,
        profile: compProfile,
        recentPayslips: payslips.map((p) => ({
          id: p._id.toString(),
          payslipNumber: p.payslipNumber,
          periodLabel: p.periodLabel,
          periodType: p.periodType,
          currency: p.currency,
          grossSalary: Number(p.grossSalary || 0),
          netSalary: Number(p.netSalary || 0),
          approvalStatus: p.approvalStatus,
          paymentStatus: p.paymentStatus,
          paidDate: p.paidDate || '',
        })),
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    const { id } = await context.params
    const memberObjId = assertValidObjectId(id, 'employee')
    const isSelf = memberObjId.toString() === ctx.membership._id.toString()

    if (!perms.canManageHr && !isSelf) {
      throw new ApiError('Insufficient permissions to update this employee profile.', 403)
    }

    const parsed = patchEmployeeSchema.parse(await request.json())
    const member = await MembershipModel.findOne({ _id: memberObjId, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Employee not found in this workspace.', 404)

    const profile = await ensureEmployeeProfile(ctx.workspace._id, member)

    // Safe personal contact fields (allowed for self OR HR/CEO)
    if (parsed.phone !== undefined) member.phone = parsed.phone
    if (parsed.location !== undefined) member.location = parsed.location
    if (parsed.timezone !== undefined) member.timezone = parsed.timezone
    if (parsed.personalEmail !== undefined) profile.personalEmail = parsed.personalEmail
    if (parsed.dateOfBirth !== undefined) profile.dateOfBirth = parsed.dateOfBirth
    if (parsed.gender !== undefined) profile.gender = parsed.gender
    if (parsed.nationality !== undefined) profile.nationality = parsed.nationality
    if (parsed.address !== undefined) profile.address = parsed.address
    if (parsed.emergencyContactName !== undefined) profile.emergencyContactName = parsed.emergencyContactName
    if (parsed.emergencyContactPhone !== undefined) profile.emergencyContactPhone = parsed.emergencyContactPhone
    if (parsed.emergencyContactRelation !== undefined) {
      profile.emergencyContactRelation = parsed.emergencyContactRelation
    }

    // HR/CEO-only fields
    const touchesHrField =
      parsed.name !== undefined ||
      parsed.employeeCode !== undefined ||
      parsed.designation !== undefined ||
      parsed.department !== undefined ||
      parsed.workspaceRole !== undefined ||
      parsed.hrAccess !== undefined ||
      parsed.employmentType !== undefined ||
      parsed.workMode !== undefined ||
      parsed.status !== undefined ||
      parsed.joiningDate !== undefined ||
      parsed.resignationDate !== undefined ||
      parsed.probationEndDate !== undefined ||
      parsed.reportingManagerId !== undefined ||
      parsed.capacityHours !== undefined ||
      parsed.allocatedHours !== undefined ||
      parsed.billableRate !== undefined ||
      parsed.skills !== undefined ||
      parsed.leaveAllowance !== undefined ||
      parsed.hrNotes !== undefined

    if (touchesHrField) {
      if (!perms.canManageHr) {
        throw new ApiError('Only CEO/Owner or HR/Admin can modify employment fields.', 403)
      }

      if (parsed.name !== undefined) {
        member.name = parsed.name
        member.initials = makeInitials(parsed.name)
      }
      if (parsed.designation !== undefined) member.jobTitle = parsed.designation
      if (parsed.department !== undefined) member.department = parsed.department
      if (parsed.status !== undefined) member.status = parsed.status
      if (parsed.capacityHours !== undefined) member.capacityHours = parsed.capacityHours
      if (parsed.allocatedHours !== undefined) member.allocatedHours = parsed.allocatedHours
      if (parsed.billableRate !== undefined) member.billableRate = parsed.billableRate
      if (parsed.skills !== undefined) member.skills = parsed.skills

      if (parsed.workspaceRole !== undefined) {
        if (!perms.canManageRoles) {
          throw new ApiError('Only Workspace Owners or Admins can change roles.', 403)
        }
        if (member.role === 'Owner') {
          throw new ApiError('Workspace Owner role cannot be changed here.', 400)
        }
        member.role = parsed.workspaceRole
      }

      if (parsed.hrAccess !== undefined) {
        if (ctx.membership.role !== 'Owner') {
          throw new ApiError('Only CEO/Owner can grant or revoke HR Admin access.', 403)
        }
        member.hrAccess = parsed.hrAccess
      }

      if (parsed.employeeCode !== undefined) {
        const nextCode = parsed.employeeCode.toUpperCase()
        const conflict = await EmployeeProfileModel.findOne({
          workspaceId: ctx.workspace._id,
          employeeCode: nextCode,
          _id: { $ne: profile._id },
        })
        if (conflict) throw new ApiError(`Employee ID ${nextCode} is already assigned.`, 409)
        profile.employeeCode = nextCode
      }

      if (parsed.employmentType !== undefined) profile.employmentType = parsed.employmentType
      if (parsed.workMode !== undefined) profile.workMode = parsed.workMode
      if (parsed.joiningDate !== undefined) {
        profile.joiningDate = parsed.joiningDate
        if (parsed.joiningDate) {
          member.joinedAt = new Date(`${parsed.joiningDate}T00:00:00Z`)
        }
      }
      if (parsed.resignationDate !== undefined) profile.resignationDate = parsed.resignationDate
      if (parsed.probationEndDate !== undefined) profile.probationEndDate = parsed.probationEndDate
      if (parsed.leaveAllowance !== undefined) profile.leaveAllowance = parsed.leaveAllowance
      if (parsed.hrNotes !== undefined) profile.hrNotes = parsed.hrNotes

      if (parsed.reportingManagerId !== undefined) {
        if (!parsed.reportingManagerId) {
          profile.reportingManagerId = undefined
        } else {
          if (parsed.reportingManagerId === member._id.toString()) {
            throw new ApiError('An employee cannot be their own reporting manager.', 400)
          }
          const mgrId = assertValidObjectId(parsed.reportingManagerId, 'reporting manager')
          const mgr = await MembershipModel.findOne({ _id: mgrId, workspaceId: ctx.workspace._id }).select('_id')
          if (!mgr) throw new ApiError('Reporting manager not found in this workspace.', 404)
          profile.reportingManagerId = mgrId
        }
      }
    }

    await Promise.all([member.save(), profile.save()])

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'updated HR profile for',
      target: `${member.name} (${profile.employeeCode})`,
      type: 'team',
    })

    return ok({
      updated: true,
      membershipId: member._id.toString(),
      employeeCode: profile.employeeCode,
      status: member.status,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    if (!perms.canDelete) {
      throw new ApiError('Only CEO/Owner or HR/Admin can offboard or remove employees.', 403)
    }

    const { id } = await context.params
    const memberObjId = assertValidObjectId(id, 'employee')
    const { searchParams } = new URL(request.url)
    const mode = searchParams.get('mode') === 'resign' ? 'resign' : 'delete'

    const member = await MembershipModel.findOne({ _id: memberObjId, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Employee not found in this workspace.', 404)
    if (member.role === 'Owner') throw new ApiError('Cannot remove the workspace Owner/CEO.', 400)

    const profile = await ensureEmployeeProfile(ctx.workspace._id, member)

    if (mode === 'resign') {
      member.status = 'Resigned'
      if (!profile.resignationDate) {
        profile.resignationDate = new Date().toISOString().slice(0, 10)
      }
      await Promise.all([member.save(), profile.save()])

      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: 'marked employee resigned',
        target: `${member.name} (${profile.employeeCode})`,
        type: 'team',
      })
      return ok({ resigned: true, status: 'Resigned' })
    }

    const payrollCount = await PayrollRecordModel.countDocuments({
      workspaceId: ctx.workspace._id,
      membershipId: member._id,
    })
    if (payrollCount > 0) {
      throw new ApiError(
        `Cannot permanently delete an employee with ${payrollCount} payroll record(s). Mark them as Resigned instead to preserve financial audit history.`,
        409,
      )
    }

    await Promise.all([
      EmployeeProfileModel.deleteOne({ _id: profile._id, workspaceId: ctx.workspace._id }),
      SalaryProfileModel.deleteOne({ membershipId: member._id, workspaceId: ctx.workspace._id }),
      MembershipModel.deleteOne({ _id: member._id, workspaceId: ctx.workspace._id }),
    ])

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'removed employee',
      target: `${member.name} (${profile.employeeCode})`,
      type: 'team',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
