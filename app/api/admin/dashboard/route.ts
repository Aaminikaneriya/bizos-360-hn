import { MembershipModel } from '@/lib/models/membership'
import { PlatformPaymentModel } from '@/lib/models/platform-payment'
import { SubscriptionModel } from '@/lib/models/subscription'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { requireAdminAuth } from '@/lib/server/admin-auth'
import { handleApiError, ok } from '@/lib/server/api-response'

const PLAN_MONTHLY_USD: Record<string, number> = {
  free: 0,
  starter: 29,
  professional: 79,
  business: 149,
}

export async function GET() {
  try {
    await requireAdminAuth()

    const [users, workspaces, memberships, subscriptions, payments] = await Promise.all([
      UserModel.find({}).sort({ createdAt: -1 }).lean(),
      WorkspaceModel.find({}).sort({ createdAt: -1 }).lean(),
      MembershipModel.find({}).select('workspaceId userId role').lean(),
      SubscriptionModel.find({}).lean(),
      PlatformPaymentModel.find({}).sort({ createdAt: -1 }).lean(),
    ])

    const wsById = new Map(workspaces.map((w) => [w._id.toString(), w]))
    const subByWs = new Map(subscriptions.map((s) => [s.workspaceId.toString(), s]))
    const memberByUser = new Map<string, { workspaceId: string; role: string }>()
    for (const m of memberships) {
      if (m.userId && !memberByUser.has(m.userId.toString())) {
        memberByUser.set(m.userId.toString(), {
          workspaceId: m.workspaceId.toString(),
          role: m.role,
        })
      }
    }

    const totalUsers = users.length
    const verifiedUsers = users.filter((u) => u.emailVerified).length
    const totalWorkspaces = workspaces.length
    const activeWorkspaces = workspaces.filter((w) => (w.status || 'active') === 'active').length
    const activeSubscriptions = subscriptions.filter(
      (s) => s.status === 'active' || s.status === 'trialing',
    ).length
    const totalRevenue = payments
      .filter((p) => p.status === 'succeeded')
      .reduce((sum, p) => sum + (p.amount || 0), 0)

    const statusBreakdown = [
      { label: 'Active', count: subscriptions.filter((s) => s.status === 'active').length, tone: 'bg-primary' },
      { label: 'Trialing', count: subscriptions.filter((s) => s.status === 'trialing').length, tone: 'bg-gold' },
      { label: 'Past due', count: subscriptions.filter((s) => s.status === 'past_due').length, tone: 'bg-muted-foreground' },
      { label: 'Cancelled', count: subscriptions.filter((s) => s.status === 'canceled').length, tone: 'bg-destructive' },
    ]

    // Build last 6 months real revenue + subscription cumulative/new metrics
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const now = new Date()
    const seriesBuckets: { key: string; month: string; revenue: number; subscriptions: number }[] = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
      const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
      seriesBuckets.push({
        key: ym,
        month: monthNames[d.getUTCMonth()],
        revenue: 0,
        subscriptions: 0,
      })
    }

    for (const p of payments) {
      if (p.status !== 'succeeded') continue
      const ym = String(p.paidAt || '').slice(0, 7)
      const b = seriesBuckets.find((x) => x.key === ym)
      if (b) b.revenue += p.amount || 0
    }
    for (const s of subscriptions) {
      const createdYm = s.createdAt ? new Date(s.createdAt).toISOString().slice(0, 7) : ''
      const b = seriesBuckets.find((x) => x.key === createdYm)
      if (b) b.subscriptions += 1
    }

    // Also include MRR baseline in current month if no Stripe payment records exist yet
    const estimatedMrr = subscriptions
      .filter((s) => s.status === 'active')
      .reduce((sum, s) => sum + (PLAN_MONTHLY_USD[s.planId] ?? 0), 0)

    const recentUsers = users.slice(0, 5).map((u) => {
      const activeWsId = u.activeWorkspaceId?.toString() || memberByUser.get(u._id.toString())?.workspaceId || ''
      const ws = wsById.get(activeWsId)
      const mem = memberByUser.get(u._id.toString())
      const sub = ws ? subByWs.get(ws._id.toString()) : null
      return {
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        initials: u.avatarInitials || 'U',
        emailVerified: Boolean(u.emailVerified),
        registeredAt: u.createdAt ? new Date(u.createdAt).toISOString().slice(0, 10) : '',
        workspaceName: ws?.name || 'No Workspace',
        workspaceRole: (mem?.role || 'Owner') as 'Owner' | 'Admin' | 'Manager' | 'Employee',
        planId: sub?.planId || 'free',
        status: (u.status || 'active') as 'active' | 'suspended' | 'deactivated',
      }
    })

    const recentPayments = payments.slice(0, 5).map((p) => ({
      id: p._id.toString(),
      reference: p.reference,
      workspaceName: p.workspaceName,
      customerEmail: p.customerEmail,
      planName: p.planName,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      method: p.method,
      paidAt: p.paidAt,
    }))

    return ok({
      metrics: {
        totalUsers,
        verifiedUsers,
        totalWorkspaces,
        activeWorkspaces,
        activeSubscriptions,
        totalSubscriptions: subscriptions.length,
        totalRevenue,
        estimatedMrr,
      },
      statusBreakdown,
      revenueSeries: seriesBuckets.map(({ month, revenue, subscriptions: subsCount }) => ({
        month,
        revenue,
        subscriptions: subsCount,
      })),
      recentUsers,
      recentPayments,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
