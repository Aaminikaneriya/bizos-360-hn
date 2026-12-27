import mongoose from 'mongoose'
import { z } from 'zod'
import { ContactInquiryModel } from '@/lib/models/contact-inquiry'
import { logAdminAction, requireAdminAuth } from '@/lib/server/admin-auth'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { getClientIp } from '@/lib/server/rate-limit'

const patchInquirySchema = z.object({
  status: z.enum(['New', 'Reviewed', 'Replied', 'Archived']),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdminAuth()
    const { id } = await context.params
    if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid inquiry ID.', 400)

    const parsed = patchInquirySchema.parse(await request.json())
    const inquiry = await ContactInquiryModel.findById(id)
    if (!inquiry) throw new ApiError('Inquiry not found.', 404)

    inquiry.status = parsed.status
    await inquiry.save()

    await logAdminAction({
      actor: admin.email,
      action: `Marked inquiry as ${parsed.status}`,
      target: inquiry.email,
      category: 'Settings',
      ipAddress: getClientIp(request),
    })

    return ok({
      inquiry: {
        id: inquiry._id.toString(),
        status: inquiry.status,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
