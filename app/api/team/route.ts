import crypto from 'node:crypto'
import { z } from 'zod'
import { MembershipModel } from '@/lib/models/membership'
import { UserModel } from '@/lib/models/user'
import { logActivity } from '@/lib/server/activity'
import { ApiError, created, handleApiError, ok } from '@/lib/server/api-response'
import { makeInitials, requireAuth } from '@/lib/server/auth'
import { assertPlanLimit } from '@/lib/server/plan-limits'

const createMemberSchema = z.object({
  name: z.string().trim().min(2, 'Name is required.').max(120),
  email: z.string().trim().email('Valid work email is required.').toLowerCase(),
  role: z.enum(['Admin', 'Manager', 'Employee']).default('Employee'),
  jobTitle: z.string().trim().min(2, 'Role title is required.').max(100),
  department: z.string().trim().min(2).max(80).default('Operations'),
  phone: z.string().trim().max(40).optional().default(''),
  location: z.string().trim().max(80).optional().default('Remote'),
  timezone: z.string().trim().max(40).optional().default('UTC'),
  status: z.enum(['Active', 'Remote', 'On Leave', 'Invited']).default('Active'),
  capacityHours: z.number().min(1).max(80).default(40),
  allocatedHours: z.number().min(0).max(80).default(24),
  billableRate: z.number().min(0).default(165),
  skills: z.array(z.string()).optional().default([]),
})

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim()
    const department = searchParams.get('department')
    const status = searchParams.get('status')

    const filter: Record<string, unknown> = { workspaceId: ctx.workspace._id }
    if (department && department !== 'all') filter.department = department
    if (status && status !== 'all') filter.status = status
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
      filter.$or = [{ name: rx }, { email: rx }, { jobTitle: rx }, { department: rx }, { location: rx }]
    }

    const members = await MembershipModel.find(filter).sort({ createdAt: 1 }).lean()

    return ok({
      members: members.map((m) => ({
        id: m._id.toString(),
        userId: m.userId?.toString() || '',
        name: m.name,
        email: m.email,
        initials: m.initials,
        workspaceRole: m.role,
        role: m.jobTitle,
        department: m.department,
        phone: m.phone || '—',
        location: m.location || 'Remote',
        timezone: m.timezone || 'UTC',
        status: m.status,
        capacityHours: m.capacityHours,
        allocatedHours: m.allocatedHours,
        billableRate: m.billableRate,
        skills: m.skills || [],
        joinedAt: m.joinedAt ? new Date(m.joinedAt).toISOString().slice(0, 10) : '',
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    await assertPlanLimit(ctx.workspace._id, 'seats')

    const parsed = createMemberSchema.parse(await request.json())

    const exists = await MembershipModel.findOne({ workspaceId: ctx.workspace._id, email: parsed.email })
    if (exists) {
      throw new ApiError('This email is already part of your workspace.', 409)
    }

    const existingUser = await UserModel.findOne({ email: parsed.email })
    const initials = makeInitials(parsed.name)

    const member = await MembershipModel.create({
      workspaceId: ctx.workspace._id,
      userId: existingUser?._id,
      role: parsed.role,
      name: parsed.name,
      email: parsed.email,
      initials,
      jobTitle: parsed.jobTitle,
      department: parsed.department,
      phone: parsed.phone,
      location: parsed.location,
      timezone: parsed.timezone,
      status: existingUser ? parsed.status : 'Invited',
      capacityHours: parsed.capacityHours,
      allocatedHours: parsed.allocatedHours,
      billableRate: parsed.billableRate,
      skills: parsed.skills,
      inviteToken: existingUser ? undefined : crypto.randomBytes(16).toString('hex'),
    })

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'invited team member',
      target: `${parsed.name} (${parsed.role})`,
      type: 'team',
    })

    return created({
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
