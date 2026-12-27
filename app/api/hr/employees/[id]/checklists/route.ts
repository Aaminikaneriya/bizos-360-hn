import { z } from 'zod'
import { DEFAULT_OFFBOARDING_ITEMS, DEFAULT_ONBOARDING_ITEMS } from '@/lib/hr-data'
import { MembershipModel } from '@/lib/models/membership'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { ISO_DATE_RE, ensureEmployeeProfile, getHrPermissions, serializeChecklist } from '@/lib/server/hr'

const checklistActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('add'),
    kind: z.enum(['onboarding', 'offboarding']),
    title: z.string().trim().min(2, 'Checklist item title is required.').max(200),
    category: z.string().trim().max(60).optional().default('General'),
    dueDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')).default(''),
  }),
  z.object({
    action: z.literal('toggle'),
    kind: z.enum(['onboarding', 'offboarding']),
    itemId: z.string().min(1),
    completed: z.boolean(),
  }),
  z.object({
    action: z.literal('remove'),
    kind: z.enum(['onboarding', 'offboarding']),
    itemId: z.string().min(1),
  }),
  z.object({
    action: z.literal('apply_template'),
    kind: z.enum(['onboarding', 'offboarding']),
  }),
])

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    const { id } = await context.params
    const memberObjId = assertValidObjectId(id, 'employee')
    const isSelf = memberObjId.toString() === ctx.membership._id.toString()

    const parsed = checklistActionSchema.parse(await request.json())

    // Employees may ONLY toggle items on their own onboarding checklist
    if (!perms.canManageHr) {
      if (!(isSelf && parsed.action === 'toggle' && parsed.kind === 'onboarding')) {
        throw new ApiError('Insufficient permissions to modify this checklist.', 403)
      }
    }

    const member = await MembershipModel.findOne({ _id: memberObjId, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Employee not found in this workspace.', 404)

    const profile = await ensureEmployeeProfile(ctx.workspace._id, member)
    const listKey = parsed.kind === 'onboarding' ? 'onboardingChecklist' : 'offboardingChecklist'

    if (parsed.action === 'add') {
      profile[listKey].push({
        title: parsed.title,
        category: parsed.category,
        dueDate: parsed.dueDate,
        completed: false,
        completedAt: '',
        completedByName: '',
      } as typeof profile.onboardingChecklist[number])
    } else if (parsed.action === 'toggle') {
      assertValidObjectId(parsed.itemId, 'checklist item')
      const item = profile[listKey].find((i) => i._id.toString() === parsed.itemId)
      if (!item) throw new ApiError('Checklist item not found.', 404)
      item.completed = parsed.completed
      item.completedAt = parsed.completed ? new Date().toISOString().slice(0, 10) : ''
      item.completedByName = parsed.completed ? ctx.user.name : ''
    } else if (parsed.action === 'remove') {
      assertValidObjectId(parsed.itemId, 'checklist item')
      profile[listKey] = profile[listKey].filter((i) => i._id.toString() !== parsed.itemId)
    } else if (parsed.action === 'apply_template') {
      const defaults = parsed.kind === 'onboarding' ? DEFAULT_ONBOARDING_ITEMS : DEFAULT_OFFBOARDING_ITEMS
      const existingTitles = new Set(profile[listKey].map((i) => i.title.toLowerCase()))
      for (const tpl of defaults) {
        if (!existingTitles.has(tpl.title.toLowerCase())) {
          profile[listKey].push({
            title: tpl.title,
            category: tpl.category,
            dueDate: '',
            completed: false,
            completedAt: '',
            completedByName: '',
          } as typeof profile.onboardingChecklist[number])
        }
      }
    }

    await profile.save()

    return ok({
      onboardingChecklist: serializeChecklist(profile.onboardingChecklist),
      offboardingChecklist: serializeChecklist(profile.offboardingChecklist),
    })
  } catch (err) {
    return handleApiError(err)
  }
}
