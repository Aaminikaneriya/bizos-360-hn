import { MembershipModel } from '@/lib/models/membership'
import { PayrollRecordModel } from '@/lib/models/payroll-record'
import { SalaryProfileModel } from '@/lib/models/salary-profile'
import { roundMoney } from '@/lib/payroll-data'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { MONTH_NAMES } from '@/lib/server/payroll'

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const workspaceId = ctx.workspace._id
    const isEmployee = ctx.membership.role === 'Employee'
    const { searchParams } = new URL(request.url)
    const yearParam = Number(searchParams.get('year'))
    const targetYear =
      Number.isFinite(yearParam) && yearParam >= 2020 && yearParam <= 2100
        ? yearParam
        : new Date().getUTCFullYear()

    const recordFilter: Record<string, unknown> = { workspaceId }
    if (isEmployee) {
      recordFilter.membershipId = ctx.membership._id
    }

    const [records, totalEmployees, configuredEmployees] = await Promise.all([
      PayrollRecordModel.find(recordFilter).lean(),
      isEmployee ? Promise.resolve(1) : MembershipModel.countDocuments({ workspaceId }),
      isEmployee
        ? SalaryProfileModel.countDocuments({ workspaceId, membershipId: ctx.membership._id })
        : SalaryProfileModel.countDocuments({ workspaceId }),
    ])

    const yearsSet = new Set<number>([targetYear])
    const monthly = new Map<number, { gross: number; net: number; paid: number }>()
    for (let i = 1; i <= 12; i++) monthly.set(i, { gross: 0, net: 0, paid: 0 })

    const deptMap = new Map<string, { gross: number; net: number; count: number }>()

    let totalGross = 0
    let totalNet = 0
    let totalPaid = 0
    let totalPending = 0
    let totalFailed = 0
    let totalTaxAndDeductions = 0
    let draftCount = 0
    let approvedCount = 0
    let paidCount = 0
    let pendingCount = 0
    let failedCount = 0

    for (const rec of records) {
      const m = /^(\d{4})-(\d{2})/.exec(rec.periodEnd || rec.periodStart || '')
      const recYear = m ? Number(m[1]) : targetYear
      const recMonth = m ? Number(m[2]) : 1
      yearsSet.add(recYear)
      if (recYear !== targetYear) continue

      const gross = Number(rec.grossSalary || 0)
      const net = Number(rec.netSalary || 0)
      const taxAndDed = Number(rec.totalDeductions || 0)

      totalGross += gross
      totalNet += net
      totalTaxAndDeductions += taxAndDed

      if (rec.approvalStatus === 'approved') approvedCount += 1
      else draftCount += 1

      if (rec.paymentStatus === 'paid') {
        paidCount += 1
        totalPaid += net
      } else if (rec.paymentStatus === 'failed') {
        failedCount += 1
        totalFailed += net
      } else {
        pendingCount += 1
        totalPending += net
      }

      const monthBucket = monthly.get(recMonth)
      if (monthBucket) {
        monthBucket.gross += gross
        monthBucket.net += net
        if (rec.paymentStatus === 'paid') monthBucket.paid += net
      }

      const dept = rec.department || 'Operations'
      const dBucket = deptMap.get(dept) ?? { gross: 0, net: 0, count: 0 }
      dBucket.gross += gross
      dBucket.net += net
      dBucket.count += 1
      deptMap.set(dept, dBucket)
    }

    const monthlySeries = Array.from({ length: 12 }, (_, idx) => {
      const bucket = monthly.get(idx + 1) ?? { gross: 0, net: 0, paid: 0 }
      return {
        month: MONTH_NAMES[idx],
        gross: roundMoney(bucket.gross),
        net: roundMoney(bucket.net),
        paid: roundMoney(bucket.paid),
      }
    })

    const departmentBreakdown = Array.from(deptMap.entries())
      .map(([department, d]) => ({
        department,
        gross: roundMoney(d.gross),
        net: roundMoney(d.net),
        count: d.count,
        share: totalNet > 0 ? Math.round((d.net / totalNet) * 100) : 0,
      }))
      .sort((a, b) => b.net - a.net)

    return ok({
      year: targetYear,
      availableYears: Array.from(yearsSet).sort((a, b) => b - a),
      summary: {
        totalGross: roundMoney(totalGross),
        totalNet: roundMoney(totalNet),
        totalPaid: roundMoney(totalPaid),
        totalPending: roundMoney(totalPending),
        totalFailed: roundMoney(totalFailed),
        totalTaxAndDeductions: roundMoney(totalTaxAndDeductions),
        draftCount,
        approvedCount,
        paidCount,
        pendingCount,
        failedCount,
        configuredEmployees,
        totalEmployees,
      },
      monthlySeries,
      departmentBreakdown,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
