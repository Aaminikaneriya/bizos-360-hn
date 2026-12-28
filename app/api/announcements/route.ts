import mongoose from 'mongoose'
import { z } from 'zod'
import { AnnouncementModel } from '@/lib/models/announcement'
import { logActivity } from '@/lib/server/activity'
import { dispatchNotification, getWorkspaceUserIdsByRoles } from '@/lib/server/notifications'
import { created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(4, 'Headline must be at least 4 characters.').max(160),
  body: z.string().trim().min(10, 'Message must be at least 10 characters.').max(3000),
  category: z.enum(['Company', 'Operations', 'Policy', 'Client Win']).default('Company'),
  audience: z.string().trim().max(100).default('All team'),
  targetMemberIds: z.array(z.string()).optional().default([]),
  pinned: z.boolean().optional().default(false),
})

export async function GET() {
  try {
    const ctx = await requireAuth()
    const userIdStr = ctx.user._id.toString()
    const memberId = ctx.membership._id

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (!['Owner', 'Admin'].includes(ctx.membership.role)) {
      filter.$or = [{ targetMemberIds: { $size: 0 } }, { targetMemberIds: memberId }]
    }

    const items = await AnnouncementModel.find(filter).sort({ pinned: -1, createdAt: -1 }).lean()

    return ok({
      announcements: items.map((a) => ({
        id: a._id.toString(),
        title: a.title,
        body: a.body,
        category: a.category,
        authorId: a.authorId?.toString() || '',
        authorName: a.authorName,
        authorInitials: a.authorInitials,
        publishedAt: a.createdAt ? new Date(a.createdAt).toISOString().slice(0, 10) : '',
        audience: a.audience,
        targetMemberIds: (a.targetMemberIds || []).map((t: { toString(): string }) => t.toString()),
        pinned: a.pinned,
        unread: !(a.readByUserIds || []).some((u: { toString(): string }) => u.toString() === userIdStr),
        acks: (a.ackedByUserIds || []).length,
        acked: (a.ackedByUserIds || []).some((u: { toString(): string }) => u.toString() === userIdStr),
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const parsed = createAnnouncementSchema.parse(await request.json())

    const targetIds = parsed.targetMemberIds
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id))

    const createdDoc = await AnnouncementModel.create({
      workspaceId: ctx.workspace._id,
      title: parsed.title,
      body: parsed.body,
      category: parsed.category,
      authorId: ctx.membership._id,
      authorName: ctx.user.name,
      authorInitials: ctx.user.avatarInitials,
      audience: parsed.audience || 'All team',
      targetMemberIds: targetIds,
      pinned: parsed.pinned,
      readByUserIds: [ctx.user._id],
      ackedByUserIds: [ctx.user._id],
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'published announcement',
      target: parsed.title,
      type: 'announcement',
    })

    const annRecipients = await getWorkspaceUserIdsByRoles(ctx.workspace._id, ['Owner', 'Admin', 'Manager', 'Employee'])
    void dispatchNotification({
      workspaceId: ctx.workspace._id,
      recipientUserIds: annRecipients,
      title: `Announcement: ${parsed.title}`,
      detail: parsed.body.slice(0, 220),
      href: '/announcements',
      category: 'announcement',
      priority: parsed.pinned ? 'high' : 'normal',
      eventType: 'announcement_published',
      sendEmail: Boolean(parsed.pinned),
      dedupeKey: `announcement-${createdDoc._id.toString()}`,
      excludeUserId: ctx.user._id,
    })

    return created({
      announcement: {
        id: createdDoc._id.toString(),
        title: createdDoc.title,
        body: createdDoc.body,
        category: createdDoc.category,
        authorId: createdDoc.authorId?.toString() || '',
        authorName: createdDoc.authorName,
        authorInitials: createdDoc.authorInitials,
        publishedAt: new Date(createdDoc.createdAt).toISOString().slice(0, 10),
        audience: createdDoc.audience,
        targetMemberIds: createdDoc.targetMemberIds.map((t: { toString(): string }) => t.toString()),
        pinned: createdDoc.pinned,
        unread: false,
        acks: 1,
        acked: true,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
