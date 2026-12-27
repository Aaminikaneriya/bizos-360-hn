import { z } from 'zod'
import { REVIEW_STATUSES } from '@/lib/hr-data'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { assertValidObjectId } from '@/lib/server/crm'
import { ISO_DATE_RE, ensureEmployeeProfile, getHrPermissions, serializeReviews } from '@/lib/server/hr'

const performanceActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('add'),
    period: z.string().trim().min(2, 'Review period is required (e.g. Q4 2026).').max(60),
    rating: z.number().min(1).max(5),
    goals: z.string().trim().max(1200).optional().default(''),
    strengths: z.string().trim().max(1200).optional().default(''),
    improvements: z.string().trim().max(1200).optional().default(''),
    status: z.enum(REVIEW_STATUSES).optional().default('Submitted'),
    reviewDate: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')).default(''),
  }),
  z.object({
    action: z.literal('acknowledge'),
    reviewId: z.string().min(1),
  }),
  z.object({
    action: z.literal('remove'),
    reviewId: z.string().min(1),
  }),
])

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const perms = getHrPermissions(ctx)
    const { id } = await context.params
    const memberObjId = assertValidObjectId(id, 'employee')
    const isSelf = memberObjId.toString() === ctx.membership._id.toString()

    const parsed = performanceActionSchema.parse(await request.json())
    const member = await MembershipModel.findOne({ _id: memberObjId, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Employee not found in this workspace.', 404)

    const profile = await ensureEmployeeProfile(ctx.workspace._id, member)

    if (parsed.action === 'add') {
      if (!perms.canReviewPerformance) {
        throw new ApiError('Only CEO, HR, or Managers can submit performance reviews.', 403)
      }
      if (isSelf && ctx.membership.role !== 'Owner') {
        throw new ApiError('Employees cannot review their own performance.', 403)
      }
      profile.performanceReviews.push({
        period: parsed.period,
        reviewerId: ctx.membership._id,
        reviewerName: ctx.user.name,
        rating: Math.round(parsed.rating * 2) / 2,
        goals: parsed.goals,
        strengths: parsed.strengths,
        improvements: parsed.improvements,
        status: parsed.status,
        reviewDate: parsed.reviewDate || new Date().toISOString().slice(0, 10),
      } as typeof profile.performanceReviews[number])

      await profile.save()
      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: `added performance review (${parsed.period}) for`,
        target: member.name,
        type: 'team',
      })
    } else if (parsed.action === 'acknowledge') {
      if (!isSelf && !perms.canManageHr) {
        throw new ApiError('Only the employee can acknowledge this review.', 403)
      }
      assertValidObjectId(parsed.reviewId, 'review')
      const review = profile.performanceReviews.find((r) => r._id.toString() === parsed.reviewId)
      if (!review) throw new ApiError('Performance review not found.', 404)
      review.status = 'Acknowledged'
      await profile.save()
    } else if (parsed.action === 'remove') {
      if (!perms.canManageHr) {
        throw new ApiError('Only CEO/Owner or HR/Admin can delete performance reviews.', 403)
      }
      assertValidObjectId(parsed.reviewId, 'review')
      profile.performanceReviews = profile.performanceReviews.filter(
        (r) => r._id.toString() !== parsed.reviewId,
      )
      await profile.save()
    }

    return ok({ performanceReviews: serializeReviews(profile.performanceReviews) })
  } catch (err) {
    return handleApiError(err)
  }
}
