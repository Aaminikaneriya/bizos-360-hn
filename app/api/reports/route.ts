import { AttendanceModel } from '@/lib/models/attendance'
import { ClientModel } from '@/lib/models/client'
import { FinanceTransactionModel } from '@/lib/models/finance-transaction'
import { InvoiceModel } from '@/lib/models/invoice'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { TaskModel } from '@/lib/models/task'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { buildCashflowSeries } from '@/lib/server/finance'

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const workspaceId = ctx.workspace._id
    const { searchParams } = new URL(request.url)
    const monthsParam = Number(searchParams.get('months') || '12')
    const monthsCount = [3, 6, 12].includes(monthsParam) ? monthsParam : 12

    const [invoices, transactions, members, projects, clients, attendance, tasks] = await Promise.all([
      InvoiceModel.find({ workspaceId }).lean(),
      FinanceTransactionModel.find({ workspaceId }).lean(),
      MembershipModel.find({ workspaceId }).lean(),
      ProjectModel.find({ workspaceId }).lean(),
      ClientModel.find({ workspaceId }).sort({ annualValue: -1 }).lean(),
      AttendanceModel.find({ workspaceId }).lean(),
      TaskModel.find({ workspaceId }).lean(),
    ])

    const cashflow = buildCashflowSeries({
      invoices,
      transactions,
      targetYear: new Date().getUTCFullYear(),
    })

    const revenueSeries = cashflow.monthlySeries
      .slice(-monthsCount)
      .map(({ month, revenue, expenses }) => ({ month, revenue, expenses }))

    const deptMap = new Map<string, { billable: number; allocated: number; capacity: number; count: number }>()
    for (const m of members) {
      const dept = m.department || 'Operations'
      const cur = deptMap.get(dept) ?? { billable: 0, allocated: 0, capacity: 0, count: 0 }
      cur.billable += (m.allocatedHours || 0) * (m.billableRate || 0) * 4
      cur.allocated += m.allocatedHours || 0
      cur.capacity += m.capacityHours || 40
      cur.count += 1
      deptMap.set(dept, cur)
    }

    const departmentPerformance = Array.from(deptMap.entries()).map(([dept, stats]) => ({
      dept,
      billable: Math.round(stats.billable),
      utilization: stats.capacity ? Math.round((stats.allocated / stats.capacity) * 100) : 0,
      members: stats.count,
    }))

    const totalCapacity = members.reduce((s, m) => s + (m.capacityHours || 40), 0)
    const totalAllocated = members.reduce((s, m) => s + (m.allocatedHours || 0), 0)
    const avgUtil = totalCapacity ? Math.round((totalAllocated / totalCapacity) * 100) : 0

    const shifts = attendance.filter((a) => a.kind === 'shift')
    const leaves = attendance.filter((a) => a.kind === 'leave')
    const totalWorkedHours = Math.round(shifts.reduce((s, sh) => s + (sh.workingMinutes || 0), 0) / 60)

    return ok({
      revenueSeries,
      departmentPerformance,
      teamSummary: {
        totalMembers: members.length,
        avgUtilization: avgUtil,
        totalAllocatedHours: totalAllocated,
        totalCapacityHours: totalCapacity,
      },
      attendanceSummary: {
        totalShifts: shifts.length,
        totalWorkedHours,
        pendingLeaves: leaves.filter((l) => l.leaveStatus === 'pending').length,
        approvedLeaves: leaves.filter((l) => l.leaveStatus === 'approved').length,
      },
      taskSummary: {
        total: tasks.length,
        done: tasks.filter((t) => t.status === 'done').length,
        inProgress: tasks.filter((t) => t.status === 'in_progress').length,
      },
      topClients: clients.slice(0, 6).map((c) => ({
        id: c._id.toString(),
        company: c.company,
        industry: c.industry,
        status: c.status,
        annualValue: c.annualValue,
      })),
      projectBudgets: projects.slice(0, 6).map((p) => ({
        id: p._id.toString(),
        slug: p.slug,
        name: p.name,
        budget: p.budget,
        spent: p.spent,
        progress: p.progress,
        status: p.status,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
