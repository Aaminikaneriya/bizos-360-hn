import mongoose from 'mongoose'
import { z } from 'zod'
import { WorkspaceModel } from '@/lib/models/workspace'
import { logAdminAction, requireAdminAuth } from '@/lib/server/admin-auth'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { getClientIp } from '@/lib/server/rate-limit'

const patchWorkspaceSchema = z.object({
  status: z.enum(['active', 'suspended', 'trial']),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdminAuth()
    const { id } = await context.params
    if (!mongoose.isValidObjectId(id)) throw new ApiError('Invalid workspace ID.', 400)

    const parsed = patchWorkspaceSchema.parse(await request.json())
    const ws = await WorkspaceModel.findById(id)
    if (!ws) throw new ApiError('Workspace not found.', 404)

    ws.status = parsed.status
    await ws.save()

    await logAdminAction({
      actor: admin.email,
      action: `Updated workspace status to ${parsed.status}`,
      target: ws.name,
      category: 'Workspace',
      ipAddress: getClientIp(request),
    })

    return ok({
      workspace: {
        id: ws._id.toString(),
        status: ws.status,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
