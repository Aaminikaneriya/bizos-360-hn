import fs from 'node:fs/promises'
import path from 'node:path'
import { NextResponse } from 'next/server'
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

    const filePath = path.join(process.cwd(), '.uploads', ctx.workspace._id.toString(), filename)
    const data = await fs.readFile(filePath).catch(() => null)
    if (!data) throw new ApiError('File not found.', 404)

    const ext = path.extname(filename)
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': CONTENT_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'private, max-age=3600',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
