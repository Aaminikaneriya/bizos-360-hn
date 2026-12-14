import { z } from 'zod'
import { AnnouncementModel } from '@/lib/models/announcement'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const patchSchema = z.object({
  title: z.string().trim().min(4).max(160).optional(),
  body: z.string().trim().min(10).max(3000).optional(),
  category: z.enum(['Company', 'Operations', 'Policy', 'Client Win']).optional(),
  pinned: z.boolean().optional(),
  markRead: z.boolean().optional(),
  toggleAck: z.boolean().optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const parsed = patchSchema.parse(await request.json())

    const ann = await AnnouncementModel.findOne({ _id: id, workspaceId: ctx.workspace._id })
    if (!ann) throw new ApiError('Announcement not found.', 404)

    const isModerator = ['Owner', 'Admin', 'Manager'].includes(ctx.membership.role)
    if ((parsed.title !== undefined || parsed.body !== undefined || parsed.category !== undefined || parsed.pinned !== undefined) && !isModerator) {
      throw new ApiError('Insufficient permissions to edit announcements.', 403)
    }

    if (parsed.title !== undefined) ann.title = parsed.title
    if (parsed.body !== undefined) ann.body = parsed.body
    if (parsed.category !== undefined) ann.category = parsed.category
    if (parsed.pinned !== undefined) ann.pinned = parsed.pinned

    const userIdStr = ctx.user._id.toString()
    if (parsed.markRead) {
      if (!ann.readByUserIds.some((u: { toString(): string }) => u.toString() === userIdStr)) {
        ann.readByUserIds.push(ctx.user._id)
      }
    }

    if (parsed.toggleAck) {
      const idx = ann.ackedByUserIds.findIndex((u: { toString(): string }) => u.toString() === userIdStr)
      if (idx >= 0) ann.ackedByUserIds.splice(idx, 1)
      else ann.ackedByUserIds.push(ctx.user._id)

      if (!ann.readByUserIds.some((u: { toString(): string }) => u.toString() === userIdStr)) {
        ann.readByUserIds.push(ctx.user._id)
      }
    }

    await ann.save()

    return ok({
      announcement: {
        id: ann._id.toString(),
        title: ann.title,
        body: ann.body,
        category: ann.category,
        authorName: ann.authorName,
        authorInitials: ann.authorInitials,
        publishedAt: new Date(ann.createdAt).toISOString().slice(0, 10),
        audience: ann.audience,
        pinned: ann.pinned,
        unread: !ann.readByUserIds.some((u: { toString(): string }) => u.toString() === userIdStr),
        acks: ann.ackedByUserIds.length,
        acked: ann.ackedByUserIds.some((u: { toString(): string }) => u.toString() === userIdStr),
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const deleted = await AnnouncementModel.findOneAndDelete({ _id: id, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Announcement not found.', 404)
    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
