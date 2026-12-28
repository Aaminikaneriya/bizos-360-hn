import { z } from 'zod'
import { NOTIFICATION_CATEGORIES, NOTIFICATION_PRIORITIES } from '@/lib/notifications-data'
import { NotificationModel, type NotificationDoc } from '@/lib/models/notification'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { dispatchNotification, serializeNotification } from '@/lib/server/notifications'

const createNotificationSchema = z.object({
  userId: z.string().optional(),
  title: z.string().trim().min(2, 'Title is required.').max(180),
  detail: z.string().trim().min(2, 'Detail message is required.').max(1000),
  href: z.string().trim().max(200).optional().default('/overview'),
  category: z.enum(NOTIFICATION_CATEGORIES).default('system'),
  priority: z.enum(NOTIFICATION_PRIORITIES).default('normal'),
  eventType: z.string().trim().max(80).optional().default('manual'),
  sendEmail: z.boolean().optional().default(false),
  dedupeKey: z.string().trim().max(120).optional().default(''),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category') || 'all'
    const priority = searchParams.get('priority') || 'all'
    const readParam = searchParams.get('read') || 'all'
    const q = (searchParams.get('q') || '').trim()
    const scope = searchParams.get('scope') === 'workspace' ? 'workspace' : 'mine'
    const page = Math.max(1, Number(searchParams.get('page') || 1))
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 30)))

    const isAdmin = ['Owner', 'Admin'].includes(ctx.membership.role)
    const baseFilter: Record<string, unknown> = { workspaceId: ctx.workspace._id }

    if (scope === 'workspace' && isAdmin) {
      // Admin auditing all workspace notifications
    } else {
      // Strictly user-scoped (also include legacy workspace-wide rows that have no userId)
      baseFilter.$or = [{ userId: ctx.user._id }, { userId: { $exists: false } }, { userId: null }]
    }

    const filter: Record<string, unknown> = { ...baseFilter }
    if (category !== 'all') filter.category = category
    if (priority !== 'all') filter.priority = priority
    if (readParam === 'unread') filter.read = false
    if (readParam === 'read') filter.read = true
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$and = [{ $or: [{ title: rx }, { detail: rx }] }]
    }

    const [rows, total, unreadCount] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean() as unknown as Promise<NotificationDoc[]>,
      NotificationModel.countDocuments(filter),
      NotificationModel.countDocuments({
        workspaceId: ctx.workspace._id,
        read: false,
        $or: [{ userId: ctx.user._id }, { userId: { $exists: false } }, { userId: null }],
      }),
    ])

    return ok({
      notifications: rows.map((r) => serializeNotification(r)),
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const parsed = createNotificationSchema.parse(await request.json())
    const isAdmin = ['Owner', 'Admin', 'Manager'].includes(ctx.membership.role)

    let targetUserId = ctx.user._id.toString()
    if (parsed.userId && parsed.userId !== targetUserId) {
      if (!isAdmin) {
        throw new ApiError('Only Admins or Managers can send notifications to other users.', 403)
      }
      targetUserId = assertValidObjectId(parsed.userId, 'recipient user').toString()
    }

    const result = await dispatchNotification({
      workspaceId: ctx.workspace._id,
      recipientUserIds: [targetUserId],
      title: parsed.title,
      detail: parsed.detail,
      href: parsed.href,
      category: parsed.category,
      priority: parsed.priority,
      eventType: parsed.eventType,
      sendEmail: parsed.sendEmail,
      dedupeKey: parsed.dedupeKey,
    })

    const latest = (await NotificationModel.findOne({
      workspaceId: ctx.workspace._id,
      userId: targetUserId,
      title: parsed.title,
    })
      .sort({ createdAt: -1 })
      .lean()) as unknown as NotificationDoc | null

    return created({
      dispatched: result,
      notification: latest ? serializeNotification(latest) : null,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
