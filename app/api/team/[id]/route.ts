import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { makeInitials, requireAuth } from '@/lib/server/auth'

const patchMemberSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['Admin', 'Manager', 'Employee']).optional(),
  jobTitle: z.string().trim().min(2).max(100).optional(),
  department: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(40).optional(),
  location: z.string().trim().max(80).optional(),
  timezone: z.string().trim().max(40).optional(),
  status: z.enum(['Active', 'Remote', 'On Leave', 'Invited']).optional(),
  capacityHours: z.number().min(1).max(80).optional(),
  allocatedHours: z.number().min(0).max(80).optional(),
  billableRate: z.number().min(0).optional(),
  skills: z.array(z.string()).optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const parsed = patchMemberSchema.parse(await request.json())

    const member = await MembershipModel.findOne({ _id: id, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Team member not found.', 404)

    if (parsed.role !== undefined) {
      if (!['Owner', 'Admin'].includes(ctx.membership.role)) {
        throw new ApiError('Only Workspace Owners or Admins can change member roles.', 403)
      }
      if (member.role === 'Owner') {
        throw new ApiError('Workspace Owner role cannot be reassigned here.', 400)
      }
      member.role = parsed.role
    }

    if (parsed.name !== undefined) {
      member.name = parsed.name
      member.initials = makeInitials(parsed.name)
    }
    if (parsed.jobTitle !== undefined) member.jobTitle = parsed.jobTitle
    if (parsed.department !== undefined) member.department = parsed.department
    if (parsed.phone !== undefined) member.phone = parsed.phone
    if (parsed.location !== undefined) member.location = parsed.location
    if (parsed.timezone !== undefined) member.timezone = parsed.timezone
    if (parsed.status !== undefined) member.status = parsed.status
    if (parsed.capacityHours !== undefined) member.capacityHours = parsed.capacityHours
    if (parsed.allocatedHours !== undefined) member.allocatedHours = parsed.allocatedHours
    if (parsed.billableRate !== undefined) member.billableRate = parsed.billableRate
    if (parsed.skills !== undefined) member.skills = parsed.skills

    await member.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'updated team profile',
      target: member.name,
      type: 'team',
    })

    return ok({
      member: {
        id: member._id.toString(),
        userId: member.userId?.toString() || '',
        name: member.name,
        email: member.email,
        initials: member.initials,
        workspaceRole: member.role,
        role: member.jobTitle,
        department: member.department,
        phone: member.phone || '—',
        location: member.location,
        timezone: member.timezone,
        status: member.status,
        capacityHours: member.capacityHours,
        allocatedHours: member.allocatedHours,
        billableRate: member.billableRate,
        skills: member.skills,
        joinedAt: new Date(member.joinedAt).toISOString().slice(0, 10),
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params

    const member = await MembershipModel.findOne({ _id: id, workspaceId: ctx.workspace._id })
    if (!member) throw new ApiError('Team member not found.', 404)
    if (member.role === 'Owner') throw new ApiError('Cannot remove the workspace Owner.', 400)

    await MembershipModel.deleteOne({ _id: member._id, workspaceId: ctx.workspace._id })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'removed team member',
      target: member.name,
      type: 'team',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
