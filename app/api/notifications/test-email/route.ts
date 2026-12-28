import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { sendTransactionalEmail } from '@/lib/server/email'

export async function POST() {
  try {
    const ctx = await requireAuth()
    if (!['Owner', 'Admin'].includes(ctx.membership.role)) {
      throw new ApiError('Only Workspace Owners or Admins can send test emails.', 403)
    }

    const res = await sendTransactionalEmail({
      to: ctx.user.email,
      subject: 'BizOS 360 — Test Notification Email',
      eyebrow: ctx.workspace.name,
      heading: 'Email notifications are working',
      body: `Hi ${ctx.user.name}, this is a live delivery test from your BizOS 360 workspace via Resend.`,
      ctaLabel: 'Open Notification Center',
      ctaPath: '/notifications',
      workspaceId: ctx.workspace._id,
      userId: ctx.user._id,
      category: 'system',
      eventType: 'test_email',
    })

    return ok({ result: res })
  } catch (err) {
    return handleApiError(err)
  }
}
