import crypto from 'node:crypto'
import { z } from 'zod'
import {
  DEFAULT_LEAVE_ALLOWANCE,
  DEFAULT_ONBOARDING_ITEMS,
  EMPLOYMENT_TYPES,
  HR_STATUSES,
  WORK_MODES,
  type HrDirectoryItem,
} from '@/lib/hr-data'
import { AttendanceModel } from '@/lib/models/attendance'
import { EmployeeProfileModel } from '@/lib/models/employee-profile'
import { MembershipModel } from '@/lib/models/membership'
import { SalaryProfileModel } from '@/lib/models/salary-profile'
import { UserModel } from '@/lib/models/user'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification, getWorkspaceUserIdsByRoles } from '@/lib/server/notifications'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { makeInitials, requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import {
  ISO_DATE_RE,
  averageRating,
  computeLeaveBalances,
  generateNextEmployeeCode,
  getHrPermissions,
  normalizeHrStatus,
  onboardingProgress,
} from '@/lib/server/hr'
import { assertPlanLimit } from '@/lib/server/plan-limits'

const registerEmployeeSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().email('Valid work email is required.').toLowerCase(),
  workspaceRole: z.enum(['Admin', 'Manager', 'Employee']).default('Employee'),
  hrAccess: z.boolean().optional().default(false),
  designation: z.string().trim().min(2, 'Designation is required.').max(100),
  department: z.string().trim().min(2, 'Department is required.').max(80).default('Operations'),
  employmentType: z.enum(EMPLOYMENT_TYPES).default('Full-time'),
  workMode: z.enum(WORK_MODES).default('Hybrid'),
  status: z.enum(HR_STATUSES).default('Active'),
  joiningDate: z.string().regex(ISO_DATE_RE, 'Use YYYY-MM-DD date format.').optional().or(z.literal('')).default(''),
  probationEndDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')).default(''),
  reportingManagerId: z.string().optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  location: z.string().trim().max(80).optional().default('Remote'),
  timezone: z.string().trim().max(40).optional().default('UTC'),
  personalEmail: z.string().trim().email().optional().or(z.literal('')).default(''),
  dateOfBirth: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')).default(''),
  gender: z.enum(['', 'Male', 'Female', 'Non-binary', 'Prefer not to say']).optional().default(''),
  nationality: z.string().trim().max(80).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  emergencyContactName: z.string().trim().max(120).optional().default(''),
  emergencyContactPhone: z.string().trim().max(40).optional().default(''),
  emergencyContactRelation: z.string().trim().max(60).optional().default(''),
  seedOnboarding: z.boolean().optional().default(true),
  // Optional initial salary integrated directly with Payroll
  basicSalary: z.number().min(0).max(10_000_000).optional(),
  allowances: z.number().min(0).max(10_000_000).optional().default(0),
  taxRatePct: z.number().min(0).max(60).optional().default(0),
  payFrequency: z.enum(['monthly', 'weekly']).optional().default('monthly'),
  salaryCurrency: z.enum(['USD', 'EUR', 'GBP']).optional().default('USD'),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    const { searchParams } = new URL(request.url)

    const q = (searchParams.get('q') || '').trim().toLowerCase()
    const department = searchParams.get('department') || 'all'
    const status = searchParams.get('status') || 'all'
    const employmentType = searchParams.get('employmentType') || 'all'
    const workMode = searchParams.get('workMode') || 'all'
    const sortBy = searchParams.get('sortBy') || 'joined'
    const page = Math.max(1, Number(searchParams.get('page') || 1))
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 12)))

    const memberFilter: Record<string, unknown> = perms.canViewAll
      ? { workspaceId: ctx.workspace._id }
      : { _id: ctx.membership._id, workspaceId: ctx.workspace._id }

    if (department !== 'all') memberFilter.department = department
    if (status !== 'all') memberFilter.status = status

    const year = new Date().getUTCFullYear()
    const [members, profiles, leaves, salaries] = await Promise.all([
      MembershipModel.find(memberFilter).sort({ createdAt: -1 }).lean(),
      EmployeeProfileModel.find(
        perms.canViewAll
          ? { workspaceId: ctx.workspace._id }
          : { workspaceId: ctx.workspace._id, membershipId: ctx.membership._id },
      ).lean(),
      AttendanceModel.find(
        perms.canViewAll
          ? { workspaceId: ctx.workspace._id, kind: 'leave', startDate: { $regex: `^${year}-` } }
          : {
              workspaceId: ctx.workspace._id,
              membershipId: ctx.membership._id,
              kind: 'leave',
              startDate: { $regex: `^${year}-` },
            },
      ).lean(),
      perms.canManageComp
        ? SalaryProfileModel.find({ workspaceId: ctx.workspace._id }).lean()
        : SalaryProfileModel.find({
            workspaceId: ctx.workspace._id,
            membershipId: ctx.membership._id,
          }).lean(),
    ])

    const profileMap = new Map(profiles.map((p) => [p.membershipId.toString(), p]))
    const salaryMap = new Map(salaries.map((s) => [s.membershipId.toString(), s]))
    const leavesByMember = new Map<string, typeof leaves>()
    for (const l of leaves) {
      const key = l.membershipId.toString()
      const arr = leavesByMember.get(key) ?? []
      arr.push(l)
      leavesByMember.set(key, arr)
    }

    let items: HrDirectoryItem[] = members.map((m) => {
      const mId = m._id.toString()
      const p = profileMap.get(mId)
      const sal = salaryMap.get(mId)
      const onboard = onboardingProgress(p?.onboardingChecklist ?? [])
      const balances = computeLeaveBalances(p?.leaveAllowance, leavesByMember.get(mId) ?? [], year)
      const annualBal = balances.find((b) => b.type === 'Annual')
      const reviews = p?.performanceReviews ?? []
      const canSeeSal = perms.canManageComp || mId === ctx.membership._id.toString()

      return {
        membershipId: mId,
        userId: m.userId?.toString() || '',
        employeeCode: p?.employeeCode || 'PENDING',
        name: m.name,
        email: m.email,
        initials: m.initials,
        workspaceRole: m.role as HrDirectoryItem['workspaceRole'],
        hrAccess: Boolean((m as { hrAccess?: boolean }).hrAccess),
        designation: m.jobTitle || 'Team Member',
        department: m.department || 'Operations',
        employmentType: (p?.employmentType || 'Full-time') as HrDirectoryItem['employmentType'],
        workMode: (p?.workMode || (m.status === 'Remote' ? 'Remote' : 'Hybrid')) as HrDirectoryItem['workMode'],
        status: normalizeHrStatus(m.status),
        joiningDate:
          p?.joiningDate || (m.joinedAt ? new Date(m.joinedAt).toISOString().slice(0, 10) : ''),
        location: m.location || 'Remote',
        phone: m.phone || '',
        onboardingCompleted: onboard.completed,
        onboardingTotal: onboard.total,
        onboardingPct: onboard.pct,
        annualLeaveRemaining: annualBal?.remaining ?? DEFAULT_LEAVE_ALLOWANCE.annual,
        avgRating: averageRating(reviews),
        reviewCount: reviews.length,
        salaryConfigured: Boolean(sal),
        basicSalary: canSeeSal && sal ? Number(sal.basicSalary || 0) : null,
        salaryCurrency: canSeeSal && sal ? String(sal.currency || 'USD') : null,
        payFrequency: canSeeSal && sal ? String(sal.payFrequency || 'monthly') : null,
      }
    })

    if (employmentType !== 'all') {
      items = items.filter((i) => i.employmentType === employmentType)
    }
    if (workMode !== 'all') {
      items = items.filter((i) => i.workMode === workMode)
    }
    if (q) {
      items = items.filter((i) =>
        [i.name, i.email, i.employeeCode, i.designation, i.department, i.location]
          .join(' ')
          .toLowerCase()
          .includes(q),
      )
    }

    if (sortBy === 'name') items.sort((a, b) => a.name.localeCompare(b.name))
    else if (sortBy === 'code') items.sort((a, b) => a.employeeCode.localeCompare(b.employeeCode))
    else if (sortBy === 'department') items.sort((a, b) => a.department.localeCompare(b.department))
    else items.sort((a, b) => b.joiningDate.localeCompare(a.joiningDate))

    const total = items.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const safePage = Math.min(page, totalPages)
    const paginated = items.slice((safePage - 1) * limit, safePage * limit)

    return ok({
      permissions: perms,
      employees: paginated,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    if (!perms.canManageHr) {
      throw new ApiError('Only CEO/Owner or HR/Admin can register new employees.', 403)
    }

    await assertPlanLimit(ctx.workspace._id, 'seats')
    const parsed = registerEmployeeSchema.parse(await request.json())

    const exists = await MembershipModel.findOne({
      workspaceId: ctx.workspace._id,
      email: parsed.email,
    })
    if (exists) {
      throw new ApiError('An employee with this email already exists in your workspace.', 409)
    }

    let reportingManagerObjId = undefined
    if (parsed.reportingManagerId) {
      const mgrId = assertValidObjectId(parsed.reportingManagerId, 'reporting manager')
      const mgrExists = await MembershipModel.findOne({
        _id: mgrId,
        workspaceId: ctx.workspace._id,
      }).select('_id')
      if (!mgrExists) {
        throw new ApiError('Reporting manager not found in this workspace.', 404)
      }
      reportingManagerObjId = mgrId
    }

    const existingUser = await UserModel.findOne({ email: parsed.email })
    const initials = makeInitials(parsed.name)
    const joiningDate = parsed.joiningDate || new Date().toISOString().slice(0, 10)
    const hrAccess = ctx.membership.role === 'Owner' ? Boolean(parsed.hrAccess) : false
    const employeeCode = await generateNextEmployeeCode(ctx.workspace._id)

    const member = await MembershipModel.create({
      workspaceId: ctx.workspace._id,
      userId: existingUser?._id,
      role: parsed.workspaceRole,
      hrAccess,
      name: parsed.name,
      email: parsed.email,
      initials,
      jobTitle: parsed.designation,
      department: parsed.department,
      phone: parsed.phone,
      location: parsed.location,
      timezone: parsed.timezone,
      status: existingUser || parsed.status === 'Inactive' || parsed.status === 'Resigned' ? parsed.status : 'Invited',
      joinedAt: new Date(`${joiningDate}T00:00:00Z`),
      inviteToken: existingUser ? undefined : crypto.randomBytes(16).toString('hex'),
    })

    const onboardingChecklist = parsed.seedOnboarding
      ? DEFAULT_ONBOARDING_ITEMS.map((item) => ({
          title: item.title,
          category: item.category,
          dueDate: '',
          completed: false,
          completedAt: '',
          completedByName: '',
        }))
      : []

    await EmployeeProfileModel.create({
      workspaceId: ctx.workspace._id,
      membershipId: member._id,
      employeeCode,
      employmentType: parsed.employmentType,
      workMode: parsed.workMode,
      joiningDate,
      probationEndDate: parsed.probationEndDate,
      reportingManagerId: reportingManagerObjId,
      personalEmail: parsed.personalEmail,
      dateOfBirth: parsed.dateOfBirth,
      gender: parsed.gender,
      nationality: parsed.nationality,
      address: parsed.address,
      emergencyContactName: parsed.emergencyContactName,
      emergencyContactPhone: parsed.emergencyContactPhone,
      emergencyContactRelation: parsed.emergencyContactRelation,
      leaveAllowance: { ...DEFAULT_LEAVE_ALLOWANCE },
      onboardingChecklist,
    })

    if (typeof parsed.basicSalary === 'number' && parsed.basicSalary > 0 && perms.canManageComp) {
      await SalaryProfileModel.findOneAndUpdate(
        { workspaceId: ctx.workspace._id, membershipId: member._id },
        {
          $set: {
            payFrequency: parsed.payFrequency,
            currency: parsed.salaryCurrency,
            basicSalary: parsed.basicSalary,
            allowances: parsed.allowances,
            taxRatePct: parsed.taxRatePct,
            effectiveDate: joiningDate,
            updatedById: ctx.user._id,
          },
        },
        { upsert: true },
      )
    }

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'registered employee',
      target: `${parsed.name} (${employeeCode})`,
      type: 'team',
    })

    const hrRecipients = await getWorkspaceUserIdsByRoles(ctx.workspace._id, ['Owner', 'Admin'])
    void dispatchNotification({
      workspaceId: ctx.workspace._id,
      recipientUserIds: [...hrRecipients, existingUser?._id],
      title: `New Employee Joined: ${parsed.name}`,
      detail: `${parsed.name} (${employeeCode}) joined ${parsed.department} as ${parsed.designation}.`,
      href: `/hr/${member._id.toString()}`,
      category: 'hr',
      priority: 'normal',
      eventType: 'employee_joined',
      sendEmail: Boolean(existingUser?._id),
      dedupeKey: `hr-joined-${member._id.toString()}`,
      excludeUserId: ctx.user._id,
    })

    return created({
      membershipId: member._id.toString(),
      employeeCode,
      name: member.name,
      email: member.email,
      status: member.status,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
