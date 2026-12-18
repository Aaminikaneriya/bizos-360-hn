import { ActivityLogModel } from '@/lib/models/activity-log'
import { ClientModel } from '@/lib/models/client'
import { InvoiceModel } from '@/lib/models/invoice'
import { NotificationModel } from '@/lib/models/notification'
import { ProjectModel } from '@/lib/models/project'
import { TaskModel } from '@/lib/models/task'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

export async function GET() {
  try {
    const ctx = await requireAuth()
    const workspaceId = ctx.workspace._id
    const todayIso = new Date().toISOString().slice(0, 10)

    const [
      totalClients,
      activeClients,
      projects,
      tasks,
      invoices,
      actions,
      activities,
      unreadNotifications,
    ] = await Promise.all([
      ClientModel.countDocuments({ workspaceId }),
      ClientModel.countDocuments({ workspaceId, status: 'Active' }),
      ProjectModel.find({ workspaceId }).sort({ updatedAt: -1 }).lean(),
      TaskModel.find({ workspaceId }).lean(),
      InvoiceModel.find({ workspaceId }).sort({ issueDate: -1 }).lean(),
      NotificationModel.find({ workspaceId, isActionItem: true }).sort({ createdAt: -1 }).lean(),
      ActivityLogModel.find({ workspaceId }).sort({ createdAt: -1 }).limit(8).lean(),
      NotificationModel.countDocuments({ workspaceId, read: false }),
    ])

    const activeProjects = projects.filter((p) => p.status === 'active')
    const openTasks = tasks.filter((t) => t.status !== 'done')
    const dueTodayTasks = openTasks.filter((t) => t.dueDate === todayIso)

    const paidTotal = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0)
    const pendingTotal = invoices.filter((i) => i.status === 'pending').reduce((s, i) => s + (i.total || 0), 0)
    const overdueTotal = invoices.filter((i) => i.status === 'overdue').reduce((s, i) => s + (i.total || 0), 0)

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const monthlyMap = new Map<string, { revenue: number; expenses: number }>()
    for (const m of monthNames) monthlyMap.set(m, { revenue: 0, expenses: 0 })

    for (const inv of invoices) {
      if (inv.status === 'draft') continue
      const dateStr = inv.paidDate || inv.issueDate
      const d = new Date(`${dateStr}T00:00:00Z`)
      const label = monthNames[Number.isNaN(d.getTime()) ? 11 : d.getUTCMonth()]
      const entry = monthlyMap.get(label)
      if (entry) {
        entry.revenue += inv.total || 0
        entry.expenses += Math.round((inv.total || 0) * 0.58)
      }
    }

    const revenueSeries = monthNames.map((month) => ({
      month,
      revenue: monthlyMap.get(month)?.revenue ?? 0,
      expenses: monthlyMap.get(month)?.expenses ?? 0,
    }))

    const deadlines = openTasks
      .filter((t) => t.dueDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 4)
      .map((t) => {
        const d = new Date(`${t.dueDate}T00:00:00Z`)
        const diff = Math.round((d.getTime() - Date.parse(`${todayIso}T00:00:00Z`)) / 86_400_000)
        return {
          id: t._id.toString(),
          title: t.title,
          project: t.projectName,
          day: String(d.getUTCDate()).padStart(2, '0'),
          month: monthNames[d.getUTCMonth()] ?? 'Dec',
          daysLeft: diff,
        }
      })

    return ok({
      counts: {
        totalClients,
        activeClients,
        activeProjects: activeProjects.length,
        totalProjects: projects.length,
        openTasks: openTasks.length,
        dueTodayTasks: dueTodayTasks.length,
        openActions: actions.filter((a) => a.actionState === 'open').length,
        unreadNotifications,
      },
      invoiceTotals: {
        paid: paidTotal,
        pending: pendingTotal,
        overdue: overdueTotal,
      },
      revenueSeries,
      projects: projects.slice(0, 4).map((p) => ({
        id: p._id.toString(),
        slug: p.slug,
        name: p.name,
        client: p.clientName,
        progress: p.progress,
        status: p.status === 'on_hold' ? 'At risk' : p.progress >= 90 ? 'Ahead' : 'On track',
        due: p.deadline,
        teamCount: p.teamIds?.length ?? 0,
      })),
      recentInvoices: invoices.slice(0, 4).map((inv) => ({
        id: inv._id.toString(),
        number: inv.number,
        client: inv.clientCompany,
        amount: inv.total,
        status: inv.status,
        date: inv.issueDate,
        currency: inv.currency,
      })),
      smartActions: actions.filter((a) => a.actionState === 'open').slice(0, 4).map((a) => ({
        id: a._id.toString(),
        title: a.title,
        detail: a.detail,
        priority: a.priority,
        cta: a.cta,
        category: a.category,
        href: a.href,
      })),
      activities: activities.map((a) => ({
        id: a._id.toString(),
        actor: a.actorName,
        initials: a.actorInitials,
        action: a.action,
        target: a.target,
        type: a.type,
        createdAt: a.createdAt,
      })),
      deadlines,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
