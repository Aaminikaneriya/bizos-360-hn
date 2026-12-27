import { MembershipModel } from '@/lib/models/membership'
import { SalaryProfileModel } from '@/lib/models/salary-profile'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { getHrPermissions } from '@/lib/server/hr'

export async function GET() {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)

    const [members, salaries] = await Promise.all([
      MembershipModel.find({ workspaceId: ctx.workspace._id }).lean(),
      perms.canManageComp
        ? SalaryProfileModel.find({ workspaceId: ctx.workspace._id }).lean()
        : Promise.resolve([]),
    ])

    const salaryMap = new Map(salaries.map((s) => [s.membershipId.toString(), s]))
    const deptMap = new Map<
      string,
      {
        department: string
        headcount: number
        activeCount: number
        onLeaveCount: number
        designations: Set<string>
        monthlyBudget: number
        leadName: string
      }
    >()

    for (const m of members) {
      const dept = m.department || 'Operations'
      const cur = deptMap.get(dept) ?? {
        department: dept,
        headcount: 0,
        activeCount: 0,
        onLeaveCount: 0,
        designations: new Set<string>(),
        monthlyBudget: 0,
        leadName: '',
      }
      cur.headcount += 1
      if (m.status === 'Active' || m.status === 'Remote') cur.activeCount += 1
      if (m.status === 'On Leave') cur.onLeaveCount += 1
      if (m.jobTitle) cur.designations.add(m.jobTitle)
      if (!cur.leadName && ['Owner', 'Admin', 'Manager'].includes(m.role)) {
        cur.leadName = m.name
      }
      if (perms.canManageComp && m.status !== 'Resigned' && m.status !== 'Inactive') {
        const sal = salaryMap.get(m._id.toString())
        if (sal) {
          const base = Number(sal.basicSalary || 0) + Number(sal.allowances || 0)
          cur.monthlyBudget += sal.payFrequency === 'weekly' ? base * 4.33 : base
        }
      }
      deptMap.set(dept, cur)
    }

    return ok({
      permissions: perms,
      departments: Array.from(deptMap.values())
        .map((d) => ({
          department: d.department,
          headcount: d.headcount,
          activeCount: d.activeCount,
          onLeaveCount: d.onLeaveCount,
          designations: Array.from(d.designations).slice(0, 6),
          leadName: d.leadName || 'Unassigned',
          monthlyBudget: perms.canManageComp ? Number(d.monthlyBudget.toFixed(2)) : null,
        }))
        .sort((a, b) => b.headcount - a.headcount),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
