import { AttendanceModel } from '@/lib/models/attendance'
import { EmployeeProfileModel } from '@/lib/models/employee-profile'
import { MembershipModel } from '@/lib/models/membership'
import { SalaryProfileModel } from '@/lib/models/salary-profile'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { averageRating, getHrPermissions, onboardingProgress } from '@/lib/server/hr'

export async function GET() {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)

    const memberFilter = perms.canViewAll
      ? { workspaceId: ctx.workspace._id }
      : { _id: ctx.membership._id, workspaceId: ctx.workspace._id }

    const [members, profiles, leaves, salaries] = await Promise.all([
      MembershipModel.find(memberFilter).lean(),
      EmployeeProfileModel.find(
        perms.canViewAll
          ? { workspaceId: ctx.workspace._id }
          : { workspaceId: ctx.workspace._id, membershipId: ctx.membership._id },
      ).lean(),
      AttendanceModel.find(
        perms.canViewAll
          ? { workspaceId: ctx.workspace._id, kind: 'leave' }
          : { workspaceId: ctx.workspace._id, membershipId: ctx.membership._id, kind: 'leave' },
      )
        .sort({ createdAt: -1 })
        .lean(),
      perms.canManageComp
        ? SalaryProfileModel.find({ workspaceId: ctx.workspace._id }).lean()
        : Promise.resolve([]),
    ])

    const profileByMember = new Map(profiles.map((p) => [p.membershipId.toString(), p]))

    let active = 0
    let remote = 0
    let onLeave = 0
    let inactive = 0
    let resigned = 0
    let invited = 0
    let onboardSum = 0
    let onboardCount = 0
    const ratingList: number[] = []
    const deptMap = new Map<string, { count: number; onLeave: number }>()
    const empTypeMap = new Map<string, number>()

    for (const m of members) {
      if (m.status === 'Active') active += 1
      else if (m.status === 'Remote') remote += 1
      else if (m.status === 'On Leave') onLeave += 1
      else if (m.status === 'Inactive') inactive += 1
      else if (m.status === 'Resigned') resigned += 1
      else if (m.status === 'Invited') invited += 1

      const dept = m.department || 'Operations'
      const curDept = deptMap.get(dept) ?? { count: 0, onLeave: 0 }
      curDept.count += 1
      if (m.status === 'On Leave') curDept.onLeave += 1
      deptMap.set(dept, curDept)

      const p = profileByMember.get(m._id.toString())
      const empType = p?.employmentType || 'Full-time'
      empTypeMap.set(empType, (empTypeMap.get(empType) ?? 0) + 1)

      if (p?.onboardingChecklist && p.onboardingChecklist.length > 0) {
        onboardSum += onboardingProgress(p.onboardingChecklist).pct
        onboardCount += 1
      }
      const avg = averageRating(p?.performanceReviews ?? [])
      if (avg !== null) ratingList.push(avg)
    }

    const pendingLeaves = leaves.filter((l) => l.leaveStatus === 'pending')

    let monthlyPayrollCommitment: number | null = null
    if (perms.canManageComp) {
      const activeIds = new Set(
        members.filter((m) => m.status !== 'Resigned' && m.status !== 'Inactive').map((m) => m._id.toString()),
      )
      monthlyPayrollCommitment = Number(
        salaries
          .filter((s) => activeIds.has(s.membershipId.toString()))
          .reduce((sum, s) => {
            const base = Number(s.basicSalary || 0) + Number(s.allowances || 0)
            return sum + (s.payFrequency === 'weekly' ? base * 4.33 : base)
          }, 0)
          .toFixed(2),
      )
    }

    return ok({
      permissions: perms,
      counts: {
        total: members.length,
        active,
        remote,
        onLeave,
        inactive,
        resigned,
        invited,
        pendingLeaves: pendingLeaves.length,
        onboardingAvgPct: onboardCount > 0 ? Math.round(onboardSum / onboardCount) : 0,
        avgPerformanceRating: ratingList.length
          ? Number((ratingList.reduce((a, b) => a + b, 0) / ratingList.length).toFixed(1))
          : null,
        monthlyPayrollCommitment,
      },
      byDepartment: Array.from(deptMap.entries())
        .map(([department, stats]) => ({ department, ...stats }))
        .sort((a, b) => b.count - a.count),
      byEmploymentType: Array.from(empTypeMap.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count),
      pendingLeaveList: pendingLeaves.slice(0, 12).map((l) => ({
        id: l._id.toString(),
        memberId: l.membershipId.toString(),
        memberName: l.memberName,
        memberInitials: l.memberInitials || 'TM',
        type: l.leaveType || 'Annual',
        startDate: l.startDate || '',
        endDate: l.endDate || '',
        days: Number(l.days || 1),
        reason: l.reason || '',
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
