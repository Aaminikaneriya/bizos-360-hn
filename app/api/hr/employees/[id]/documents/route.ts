import { z } from 'zod'
import { HR_DOCUMENT_CATEGORIES } from '@/lib/hr-data'
import { MembershipModel } from '@/lib/models/membership'
import { UploadModel } from '@/lib/models/upload'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { ISO_DATE_RE, ensureEmployeeProfile, getHrPermissions, serializeDocuments } from '@/lib/server/hr'

const addDocSchema = z.object({
  title: z.string().trim().min(2, 'Document title is required.').max(140),
  category: z.enum(HR_DOCUMENT_CATEGORIES).default('Other'),
  filename: z.string().trim().regex(/^[a-zA-Z0-9_-]+\.(png|jpg|webp|pdf)$/, 'Invalid uploaded file reference.'),
  expiryDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')).default(''),
})

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    const { id } = await context.params
    const memberObjId = assertValidObjectId(id, 'employee')
    const isSelf = memberObjId.toString() === ctx.membership._id.toString()

    if (!perms.canManageHr && !isSelf) {
      throw new ApiError('Insufficient permissions to upload documents for this employee.', 403)
    }

    const parsed = addDocSchema.parse(await request.json())
    const member = await MembershipModel.findOne({ _id: memberObjId, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Employee not found in this workspace.', 404)

    const upload = await UploadModel.findOne({
      workspaceId: ctx.workspace._id,
      filename: parsed.filename,
    }).select('filename mimeType size')
    if (!upload) {
      throw new ApiError('Uploaded file not found in this workspace. Please upload the file first.', 404)
    }

    const profile = await ensureEmployeeProfile(ctx.workspace._id, member)
    profile.documents.push({
      title: parsed.title,
      category: parsed.category,
      filename: upload.filename,
      url: `/api/uploads/${upload.filename}`,
      mimeType: upload.mimeType,
      size: upload.size,
      uploadedByName: ctx.user.name,
      uploadedAt: new Date(),
      expiryDate: parsed.expiryDate,
    } as typeof profile.documents[number])

    await profile.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: `attached HR document (${parsed.category}) to`,
      target: `${member.name} · ${parsed.title}`,
      type: 'team',
    })

    return created({ documents: serializeDocuments(profile.documents) })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    if (!perms.canManageHr) {
      throw new ApiError('Only CEO/Owner or HR/Admin can remove employee documents.', 403)
    }

    const { id } = await context.params
    const memberObjId = assertValidObjectId(id, 'employee')
    const { searchParams } = new URL(request.url)
    const docId = searchParams.get('docId') || ''
    if (!docId) throw new ApiError('docId query parameter is required.', 400)
    assertValidObjectId(docId, 'document')

    const member = await MembershipModel.findOne({ _id: memberObjId, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Employee not found in this workspace.', 404)

    const profile = await ensureEmployeeProfile(ctx.workspace._id, member)
    const beforeLen = profile.documents.length
    profile.documents = profile.documents.filter((d) => d._id.toString() !== docId)
    if (profile.documents.length === beforeLen) {
      throw new ApiError('Document not found.', 404)
    }

    await profile.save()
    return ok({ documents: serializeDocuments(profile.documents) })
  } catch (err) {
    return handleApiError(err)
  }
}
