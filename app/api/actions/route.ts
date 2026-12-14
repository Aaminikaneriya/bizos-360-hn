import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { NotificationModel } from '@/lib/models/notification'
import { logActivity } from '@/lib/server/activity'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const createActionSchema = z.object({
  title: z.string().trim().min(3, 'Action title is required.').max(160),
  detail: z.string().trim().min(3, 'Detail is required.').max(500),
  category: z.enum(['finance', 'project', 'team', 'client']).default('project'),
  priority: z.enum(['critical', 'high', 'normal']).default('normal'),
  cta: z.string().trim().max(40).default('Review'),
  href: z.string().trim().default('/overview'),
  dueLabel: z.string().trim().max(40).default('Today'),
  dueDate: z.string().trim().optional().default(''),
  impact: z.string().trim().max(60).optional().default(''),
  ownerId: z.string().optional(),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const state = searchParams.get('state')
    const category = searchParams.get('category')
    const onlyNotifications = searchParams.get('notifications') === '1'

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (!onlyNotifications) filter.isActionItem = true
    if (state && ['open', 'snoozed', 'resolved'].includes(state)) filter.actionState = state
    if (category && ['finance', 'project', 'team', 'client'].includes(category)) filter.category = category

    const items = await NotificationModel.find(filter).sort({ createdAt: -1 }).lean()

    return ok({
      items: items.map((item) => ({
        id: item._id.toString(),
        title: item.title,
        detail: item.detail,
        category: item.category,
        priority: item.priority,
        state: item.actionState,
        cta: item.cta,
        targetHref: item.href,
        dueLabel: item.dueLabel,
        dueDate: item.dueDate,
        ownerId: item.ownerId?.toString() || '',
        ownerName: item.ownerName || ctx.user.name,
        ownerInitials: item.ownerInitials || ctx.user.avatarInitials,
        impact: item.impact,
        read: item.read,
        createdAt: item.createdAt,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const body = await request.json()
    const parsed = createActionSchema.parse(body)

    const owner = parsed.ownerId
      ? await MembershipModel.findOne({ _id: parsed.ownerId, workspaceId: ctx.workspace._id })
      : ctx.membership

    const item = await NotificationModel.create({
      workspaceId: ctx.workspace._id,
      ownerId: owner?._id ?? ctx.membership._id,
      ownerName: owner?.name ?? ctx.user.name,
      ownerInitials: owner?.initials ?? ctx.user.avatarInitials,
      title: parsed.title,
      detail: parsed.detail,
      category: parsed.category,
      priority: parsed.priority,
      isActionItem: true,
      actionState: 'open',
      cta: parsed.cta,
      href: parsed.href,
      dueLabel: parsed.dueLabel,
      dueDate: parsed.dueDate,
      impact: parsed.impact,
      read: false,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'created smart action',
      target: parsed.title,
      type: 'task',
    })

    return created({
      item: {
        id: item._id.toString(),
        title: item.title,
        detail: item.detail,
        category: item.category,
        priority: item.priority,
        state: item.actionState,
        cta: item.cta,
        targetHref: item.href,
        dueLabel: item.dueLabel,
        dueDate: item.dueDate,
        ownerId: item.ownerId?.toString() || '',
        ownerName: item.ownerName,
        ownerInitials: item.ownerInitials,
        impact: item.impact,
        read: item.read,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
