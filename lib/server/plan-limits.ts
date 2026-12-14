import type mongoose from 'mongoose'
import { ClientModel } from '@/lib/models/client'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { SubscriptionModel } from '@/lib/models/subscription'
import { ApiError } from './api-response'

const PLAN_LIMITS = {
  free: { seats: 2, projects: 3, clients: 25 },
  starter: { seats: 10, projects: 100, clients: 500 },
  professional: { seats: 25, projects: 500, clients: 5000 },
  business: { seats: 50, projects: 2000, clients: 25000 },
} as const

export async function assertPlanLimit(
  workspaceId: mongoose.Types.ObjectId | string,
  resource: 'seats' | 'projects' | 'clients',
) {
  const sub = await SubscriptionModel.findOne({ workspaceId })
  const planId = (sub?.planId as keyof typeof PLAN_LIMITS | undefined) ?? 'free'
  const limits = PLAN_LIMITS[planId] ?? PLAN_LIMITS.free

  let currentCount = 0
  if (resource === 'seats') currentCount = await MembershipModel.countDocuments({ workspaceId })
  if (resource === 'projects') currentCount = await ProjectModel.countDocuments({ workspaceId })
  if (resource === 'clients') currentCount = await ClientModel.countDocuments({ workspaceId })

  if (currentCount >= limits[resource]) {
    throw new ApiError(
      `Your ${planId} plan limit of ${limits[resource]} ${resource} has been reached. Upgrade your subscription in Settings or Pricing.`,
      403,
    )
  }
}
