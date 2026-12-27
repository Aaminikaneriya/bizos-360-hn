import { ContactInquiryModel } from '@/lib/models/contact-inquiry'
import { requireAdminAuth } from '@/lib/server/admin-auth'
import { handleApiError, ok } from '@/lib/server/api-response'

export async function GET(request: Request) {
  try {
    await requireAdminAuth()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const q = (searchParams.get('q') || '').trim().toLowerCase()

    const inquiries = await ContactInquiryModel.find({}).sort({ createdAt: -1 }).lean()
    const mapped = inquiries.map((item) => ({
      id: item._id.toString(),
      name: item.name,
      email: item.email,
      company: item.company || 'Independent',
      teamSize: item.teamSize || '1-10',
      subject: item.subject,
      message: item.message,
      sourcePage: item.sourcePage || '/',
      status: item.status,
      submittedAt: item.createdAt ? new Date(item.createdAt).toISOString().slice(0, 10) : '',
    }))

    const filtered = mapped.filter((item) => {
      if (status !== 'all' && item.status !== status) return false
      if (!q) return true
      return `${item.name} ${item.email} ${item.company} ${item.subject}`.toLowerCase().includes(q)
    })

    return ok({ inquiries: filtered })
  } catch (err) {
    return handleApiError(err)
  }
}
