import { z } from 'zod'
import { HolidayModel } from '@/lib/models/holiday'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { ISO_DATE_RE, getAttendancePermissions } from '@/lib/server/attendance'

const createHolidaySchema = z.object({
  name: z.string().trim().min(2, 'Holiday name is required.').max(120),
  date: z.string().regex(ISO_DATE_RE, 'Use YYYY-MM-DD date format.'),
  region: z.string().trim().max(80).optional().default('Global'),
  type: z.enum(['Public', 'Company', 'Optional']).optional().default('Public'),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const year = searchParams.get('year')

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (year && /^\d{4}$/.test(year)) {
      filter.date = { $regex: `^${year}-` }
    }

    const holidays = await HolidayModel.find(filter).sort({ date: 1 }).lean()
    return ok({
      holidays: holidays.map((h) => ({
        id: h._id.toString(),
        name: h.name,
        date: h.date,
        region: h.region,
        type: h.type,
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth()
    const perms = getAttendancePermissions(ctx)
    if (!perms.canManageHolidays) {
      throw new ApiError('Only CEO/Owner or HR/Admin can manage company holidays.', 403)
    }

    const parsed = createHolidaySchema.parse(await request.json())
    const holiday = await HolidayModel.create({
      workspaceId: ctx.workspace._id,
      name: parsed.name,
      date: parsed.date,
      region: parsed.region,
      type: parsed.type,
      createdById: ctx.user._id,
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'added company holiday',
      target: `${parsed.name} (${parsed.date})`,
      type: 'leave',
    })

    return created({
      holiday: {
        id: holiday._id.toString(),
        name: holiday.name,
        date: holiday.date,
        region: holiday.region,
        type: holiday.type,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
