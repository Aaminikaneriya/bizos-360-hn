import { z } from 'zod'
import { PlatformPlanModel } from '@/lib/models/platform-plan'
import { SubscriptionModel } from '@/lib/models/subscription'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logAdminAction, requireAdminAuth } from '@/lib/server/admin-auth'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { getClientIp } from '@/lib/server/rate-limit'

const DEFAULT_PLANS = [
  {
    slug: 'free',
    name: 'Free',
    tagline: 'Try core CRM and task organization for solo founders.',
    monthlyPriceUsd: 0,
    yearlyPriceUsd: 0,
    maxSeats: 2,
    storageGb: 1,
    active: true,
    highlighted: false,
    sortOrder: 0,
    features: ['Up to 2 team members', 'Up to 10 active clients', '2 active projects', 'Basic overview dashboard'],
    modules: {
      crm: true,
      projects: true,
      tasks: true,
      team: false,
      invoices: false,
      attendance: false,
      reports: false,
      announcements: true,
    },
  },
  {
    slug: 'starter',
    name: 'Starter',
    tagline: 'Essential operations for growing small service teams.',
    monthlyPriceUsd: 29,
    yearlyPriceUsd: 276,
    maxSeats: 10,
    storageGb: 25,
    active: true,
    highlighted: false,
    sortOrder: 1,
    features: ['Up to 10 team members', 'Unlimited clients & deals', '15 active projects', 'Multi-currency invoicing'],
    modules: {
      crm: true,
      projects: true,
      tasks: true,
      team: true,
      invoices: true,
      attendance: false,
      reports: false,
      announcements: true,
    },
  },
  {
    slug: 'professional',
    name: 'Professional',
    tagline: 'Full operational suite for multi-team consultancies & agencies.',
    monthlyPriceUsd: 79,
    yearlyPriceUsd: 756,
    maxSeats: 25,
    storageGb: 100,
    active: true,
    highlighted: true,
    sortOrder: 2,
    features: ['Up to 25 team members', 'Unlimited projects & tasks', 'Attendance & leave approvals', 'Executive BI reports'],
    modules: {
      crm: true,
      projects: true,
      tasks: true,
      team: true,
      invoices: true,
      attendance: true,
      reports: true,
      announcements: true,
    },
  },
  {
    slug: 'business',
    name: 'Business',
    tagline: 'Scale across global entities with advanced governance.',
    monthlyPriceUsd: 149,
    yearlyPriceUsd: 1428,
    maxSeats: 50,
    storageGb: 500,
    active: true,
    highlighted: false,
    sortOrder: 3,
    features: ['Up to 50 team members', 'Dedicated onboarding support', 'Custom roles & audit logs', 'Priority SLA'],
    modules: {
      crm: true,
      projects: true,
      tasks: true,
      team: true,
      invoices: true,
      attendance: true,
      reports: true,
      announcements: true,
    },
  },
]

const planSchema = z.object({
  name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(240).optional().default(''),
  monthlyPriceUsd: z.number().min(0),
  yearlyPriceUsd: z.number().min(0),
  maxSeats: z.number().min(1),
  storageGb: z.number().min(1).default(50),
  active: z.boolean().default(true),
  highlighted: z.boolean().optional().default(false),
  features: z.array(z.string()).default([]),
  modules: z.object({
    crm: z.boolean(),
    projects: z.boolean(),
    tasks: z.boolean(),
    team: z.boolean(),
    invoices: z.boolean(),
    attendance: z.boolean(),
    reports: z.boolean(),
    announcements: z.boolean(),
  }),
})

const PLAN_AMOUNT_MAP: Record<string, { monthly: number; yearly: number; label: string }> = {
  free: { monthly: 0, yearly: 0, label: 'Free' },
  starter: { monthly: 29, yearly: 276, label: 'Starter' },
  professional: { monthly: 79, yearly: 756, label: 'Professional' },
  business: { monthly: 149, yearly: 1428, label: 'Business' },
}

export async function GET() {
  try {
    await requireAdminAuth()

    let plans = await PlatformPlanModel.find({}).sort({ sortOrder: 1, monthlyPriceUsd: 1 }).lean()
    if (plans.length === 0) {
      await PlatformPlanModel.insertMany(DEFAULT_PLANS)
      plans = await PlatformPlanModel.find({}).sort({ sortOrder: 1, monthlyPriceUsd: 1 }).lean()
    }

    const [subscriptions, workspaces, users] = await Promise.all([
      SubscriptionModel.find({}).sort({ createdAt: -1 }).lean(),
      WorkspaceModel.find({}).select('name ownerId billingEmail').lean(),
      UserModel.find({}).select('email').lean(),
    ])

    const wsById = new Map(workspaces.map((w) => [w._id.toString(), w]))
    const emailByUser = new Map(users.map((u) => [u._id.toString(), u.email]))

    return ok({
      plans: plans.map((p) => ({
        id: p._id.toString(),
        slug: p.slug,
        name: p.name,
        tagline: p.tagline,
        monthlyPriceUsd: p.monthlyPriceUsd,
        yearlyPriceUsd: p.yearlyPriceUsd,
        maxSeats: p.maxSeats,
        storageGb: p.storageGb,
        active: p.active,
        highlighted: Boolean(p.highlighted),
        features: p.features || [],
        modules: p.modules,
      })),
      subscriptions: subscriptions.map((s) => {
        const ws = wsById.get(s.workspaceId.toString())
        const ownerEmail = (ws?.ownerId ? emailByUser.get(ws.ownerId.toString()) : '') || ws?.billingEmail || ''
        const meta = PLAN_AMOUNT_MAP[s.planId] || PLAN_AMOUNT_MAP.free
        const normalizedStatus = s.status === 'canceled' ? 'cancelled' : s.status === 'past_due' ? 'expired' : s.status
        return {
          id: s._id.toString(),
          workspaceId: s.workspaceId.toString(),
          workspaceName: ws?.name || 'Workspace',
          ownerEmail,
          planName: meta.label,
          billingCycle: s.billingCycle,
          amountUsd: s.billingCycle === 'yearly' ? meta.yearly : meta.monthly,
          status: normalizedStatus,
          startedAt: s.createdAt ? new Date(s.createdAt).toISOString().slice(0, 10) : '',
          renewsAt: s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toISOString().slice(0, 10) : 'Auto',
        }
      }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdminAuth()
    const parsed = planSchema.parse(await request.json())

    const baseSlug = parsed.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'custom'
    let slug = baseSlug
    let i = 2
    while (await PlatformPlanModel.exists({ slug })) {
      slug = `${baseSlug}-${i++}`
    }

    const plan = await PlatformPlanModel.create({
      slug,
      ...parsed,
      sortOrder: 99,
    })

    await logAdminAction({
      actor: admin.email,
      action: 'Created subscription plan',
      target: parsed.name,
      category: 'Plan',
      ipAddress: getClientIp(request),
    })

    return created({
      plan: {
        id: plan._id.toString(),
        slug: plan.slug,
        name: plan.name,
        tagline: plan.tagline,
        monthlyPriceUsd: plan.monthlyPriceUsd,
        yearlyPriceUsd: plan.yearlyPriceUsd,
        maxSeats: plan.maxSeats,
        storageGb: plan.storageGb,
        active: plan.active,
        highlighted: plan.highlighted,
        features: plan.features,
        modules: plan.modules,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
