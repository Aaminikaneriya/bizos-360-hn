import path from 'node:path'
import { NextResponse } from 'next/server'
import { UploadModel } from '@/lib/models/upload'
import { ApiError, handleApiError } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
}

export async function GET(_request: Request, context: { params: Promise<{ filename: string }> }) {
  try {
    const ctx = await requireAuth()
    const { filename } = await context.params

    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp|pdf)$/.test(filename)) {
      throw new ApiError('Invalid filename.', 400)
    }

    const upload = await UploadModel.findOne({ workspaceId: ctx.workspace._id, filename }).lean()
    if (!upload || !upload.data) throw new ApiError('File not found.', 404)

    const ext = path.extname(filename)
    const body = Buffer.isBuffer(upload.data) ? upload.data : Buffer.from(upload.data.buffer ?? upload.data)
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': upload.mimeType || CONTENT_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'private, max-age=3600',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
