import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { ApiError, created, handleApiError } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const ALLOWED_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
}
const MAX_BYTES = 2 * 1024 * 1024 // 2 MB

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const formData = await request.formData()
    const file = formData.get('file')

    if (!(file instanceof File)) {
      throw new ApiError('Upload requires a file field.', 400)
    }

    const ext = ALLOWED_TYPES[file.type]
    if (!ext) {
      throw new ApiError('Unsupported file type. Allowed: PNG, JPEG, WEBP, PDF.', 400)
    }

    if (file.size > MAX_BYTES) {
      throw new ApiError('File exceeds maximum size of 2 MB.', 400)
    }

    const wsDir = path.join(process.cwd(), '.uploads', ctx.workspace._id.toString())
    await fs.mkdir(wsDir, { recursive: true })

    const filename = `${crypto.randomUUID()}.${ext}`
    const targetPath = path.join(wsDir, filename)
    const buffer = Buffer.from(await file.arrayBuffer())
    await fs.writeFile(targetPath, buffer)

    return created({
      filename,
      url: `/api/uploads/${filename}`,
      mimeType: file.type,
      size: file.size,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
