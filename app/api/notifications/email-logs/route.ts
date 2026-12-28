import { EmailLogModel, type EmailLogDoc } from '@/lib/models/email-log'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

export async function GET() {
  try {
    const ctx = await requireAuth()
    if (!['Owner', 'Admin'].includes(ctx.membership.role)) {
      throw new ApiError('Only Workspace Owners or Admins can view email delivery logs.', 403)
    }

    const logs = (await EmailLogModel.find({ workspaceId: ctx.workspace._id })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean()) as unknown as EmailLogDoc[]

    return ok({
      logs: logs.map((l) => ({
        id: l._id.toString(),
        to: l.to,
        subject: l.subject,
        category: l.category,
        eventType: l.eventType,
        status: l.status,
        providerMessageId: l.providerMessageId || '',
        error: l.error || '',
        createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : '',
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
