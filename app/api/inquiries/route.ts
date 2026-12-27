import { z } from 'zod'
import { connectToDatabase } from '@/lib/db/mongoose'
import { ContactInquiryModel } from '@/lib/models/contact-inquiry'
import { created, fail, handleApiError } from '@/lib/server/api-response'
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit'

const inquirySchema = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(120),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  company: z.string().trim().max(140).optional().default(''),
  teamSize: z.string().trim().max(40).optional().default('1-10'),
  subject: z.string().trim().min(3, 'Enter a subject.').max(200),
  message: z.string().trim().min(10, 'Enter at least 10 characters.').max(3000),
  sourcePage: z.string().trim().max(120).optional().default('/'),
})

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    const rl = checkRateLimit(`inquiry:${ip}`, 8, 15 * 60 * 1000)
    if (!rl.allowed) {
      return fail(`Too many requests. Retry in ${rl.retryAfterSeconds}s.`, 429)
    }

    const parsed = inquirySchema.parse(await request.json())
    await connectToDatabase()

    const doc = await ContactInquiryModel.create(parsed)
    return created({
      inquiryId: doc._id.toString(),
      status: doc.status,
    })
  } catch (err) {
    return handleApiError(err)
  }
}
