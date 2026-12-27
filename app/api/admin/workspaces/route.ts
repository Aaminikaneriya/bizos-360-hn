import { MembershipModel } from '@/lib/models/membership'
import { SubscriptionModel } from '@/lib/models/subscription'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { requireAdminAuth } from '@/lib/server/admin-auth'
import { handleApiError, ok } from '@/lib/server/api-response'

const PLAN_LABELS: Record<string, { name: 'Free' | 'Starter' | 'Professional' | 'Business'; mrr: number; yearlyMrr: number }> = {
  free: { name: 'Free', mrr: 0, yearlyMrr: 0 },
  starter: { name: 'Starter', mrr: 29, yearlyMrr: 23 },
  professional: { name: 'Professional', mrr: 79, yearlyMrr: 63 },
  business: { name: 'Business', mrr: 149, yearlyMrr: 119 },
}

export async function GET(request: Request) {
  try {
    await requireAdminAuth()
    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim().toLowerCase()
    const status = searchParams.get('status') || 'all'
    const plan = searchParams.get('plan') || 'all'

    const [workspaces, owners, memberships, subscriptions] = await Promise.all([
      WorkspaceModel.find({}).sort({ createdAt: -1 }).lean(),
      UserModel.find({}).select('name email').lean(),
      MembershipModel.find({}).select('workspaceId').lean(),
      SubscriptionModel.find({}).lean(),
    ])

    const ownerById = new Map(owners.map((u) => [u._id.toString(), u]))
    const subByWs = new Map(subscriptions.map((s) => [s.workspaceId.toString(), s]))
    const countByWs = new Map<string, number>()
    for (const m of memberships) {
      const key = m.workspaceId.toString()
      countByWs.set(key, (countByWs.get(key) || 0) + 1)
    }

    const mapped = workspaces.map((w) => {
      const owner = ownerById.get(w.ownerId.toString())
      const sub = subByWs.get(w._id.toString())
      const planMeta = PLAN_LABELS[sub?.planId || 'free'] || PLAN_LABELS.free
      const billingCycle = (sub?.billingCycle || 'monthly') as 'monthly' | 'yearly'
      const wsStatus = (w.status || (sub?.status === 'trialing' ? 'trial' : 'active')) as 'active' | 'trial' | 'suspended'
      return {
        id: w._id.toString(),
        name: w.name,
        slug: w.slug,
        ownerName: owner?.name || 'Workspace Owner',
        ownerEmail: owner?.email || w.billingEmail || '',
        planName: planMeta.name,
        billingCycle,
        status: wsStatus,
        memberCount: countByWs.get(w._id.toString()) || 0,
        seatLimit: sub?.seatLimit || 2,
        mrrUsd: billingCycle === 'yearly' ? planMeta.yearlyMrr : planMeta.mrr,
        createdAt: w.createdAt ? new Date(w.createdAt).toISOString().slice(0, 10) : '',
        region: w.region || w.locale?.timezone || 'Global',
      }
    })

    const filtered = mapped.filter((w) => {
      if (status !== 'all' && w.status !== status) return false
      if (plan !== 'all' && w.planName !== plan) return false
      if (!q) return true
      return `${w.name} ${w.ownerName} ${w.ownerEmail} ${w.region}`.toLowerCase().includes(q)
    })

    return ok({ workspaces: filtered })
  } catch (err) {
    return handleApiError(err)
  }
}
