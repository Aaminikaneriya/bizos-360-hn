import crypto from 'node:crypto'
import { z } from 'zod'
import { InvoiceModel, type InvoiceDoc } from '@/lib/models/invoice'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'

const shareSchema = z.object({
  action: z.enum(['generate', 'revoke']).default('generate'),
})

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const objId = assertValidObjectId(id, 'invoice')
    const parsed = shareSchema.parse(await request.json().catch(() => ({})))

    const inv = (await InvoiceModel.findOne({ _id: objId, workspaceId: ctx.workspace._id })) as InvoiceDoc | null
    if (!inv) throw new ApiError('Invoice not found.', 404)

    if (parsed.action === 'revoke') {
      inv.shareToken = ''
      await inv.save()
      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: 'revoked share link for',
        target: inv.number,
        type: 'payment',
      })
      return ok({ shareToken: '', shareUrl: '' })
    }

    const token = inv.shareToken || crypto.randomBytes(24).toString('base64url')
    inv.shareToken = token
    await inv.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'generated share link for',
      target: inv.number,
      type: 'payment',
    })

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || ''
    return ok({
      shareToken: token,
      shareUrl: `${baseUrl}/invoice/${token}`,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
