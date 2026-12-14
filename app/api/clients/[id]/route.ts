import { z } from 'zod'
import { ClientModel } from '@/lib/models/client'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const patchClientSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  company: z.string().trim().min(1).max(140).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(240).optional(),
  type: z.enum(['Enterprise', 'SMB', 'Startup', 'Agency', 'Individual']).optional(),
  status: z.enum(['New', 'Contacted', 'Interested', 'Converted', 'Active', 'Lost']).optional(),
  managerId: z.string().optional(),
  industry: z.string().trim().max(80).optional(),
  website: z.string().trim().max(120).optional(),
  employees: z.string().trim().max(30).optional(),
  annualValue: z.number().min(0).optional(),
  lastContact: z.string().optional(),
  followUpDue: z.string().nullable().optional(),
  notes: z.string().trim().max(2000).optional(),
  addNote: z.string().trim().min(1).max(1000).optional(),
  addFollowUp: z
    .object({
      date: z.string().min(1),
      channel: z.enum(['Call', 'Email', 'Meeting']).default('Call'),
      outcome: z.string().trim().min(1).max(240),
    })
    .optional(),
  toggleFollowUpId: z.string().optional(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const client = await ClientModel.findOne({ _id: id, workspaceId: ctx.workspace._id }).lean()
    if (!client) throw new ApiError('Client not found.', 404)
    return ok({ client })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const body = await request.json()
    const parsed = patchClientSchema.parse(body)

    const client = await ClientModel.findOne({ _id: id, workspaceId: ctx.workspace._id })
    if (!client) throw new ApiError('Client not found.', 404)

    const todayIso = new Date().toISOString().slice(0, 10)

    if (parsed.name !== undefined) client.name = parsed.name
    if (parsed.company !== undefined) client.company = parsed.company
    if (parsed.email !== undefined) client.email = parsed.email
    if (parsed.phone !== undefined) client.phone = parsed.phone
    if (parsed.address !== undefined) client.address = parsed.address
    if (parsed.type !== undefined) client.type = parsed.type
    if (parsed.status !== undefined) client.status = parsed.status
    if (parsed.industry !== undefined) client.industry = parsed.industry
    if (parsed.website !== undefined) client.website = parsed.website
    if (parsed.employees !== undefined) client.employees = parsed.employees
    if (parsed.annualValue !== undefined) client.annualValue = parsed.annualValue
    if (parsed.lastContact !== undefined) client.lastContact = parsed.lastContact
    if (parsed.followUpDue !== undefined) client.followUpDue = parsed.followUpDue ?? undefined
    if (parsed.notes !== undefined) client.notes = parsed.notes

    if (parsed.managerId) {
      const manager = await MembershipModel.findOne({ _id: parsed.managerId, workspaceId: ctx.workspace._id })
      if (manager) {
        client.managerId = manager._id
        client.managerName = manager.name
        client.managerInitials = manager.initials
      }
    }

    if (parsed.addNote) {
      client.internalNotes.unshift({ author: ctx.user.name, date: todayIso, body: parsed.addNote })
    }

    if (parsed.addFollowUp) {
      client.followUps.unshift({
        date: parsed.addFollowUp.date,
        channel: parsed.addFollowUp.channel,
        outcome: parsed.addFollowUp.outcome,
        done: false,
      })
      client.followUpDue = parsed.addFollowUp.date
    }

    if (parsed.toggleFollowUpId) {
      const target = client.followUps.find((f: { _id?: { toString(): string } }) => f._id?.toString() === parsed.toggleFollowUpId)
      if (target) target.done = !target.done
    }

    await client.save()

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: parsed.addNote ? 'added note on' : 'updated client',
      target: client.company,
      type: 'client',
    })

    const obj = client.toObject()
    return ok({
      client: {
        id: obj._id.toString(),
        code: obj.code,
        name: obj.name,
        company: obj.company,
        email: obj.email,
        phone: obj.phone,
        address: obj.address,
        type: obj.type,
        status: obj.status,
        managerId: obj.managerId?.toString() || '',
        managerName: obj.managerName,
        managerInitials: obj.managerInitials,
        industry: obj.industry || '—',
        website: obj.website || '—',
        employees: obj.employees || '—',
        annualValue: obj.annualValue,
        lastContact: obj.lastContact,
        createdAt: obj.createdAt ? new Date(obj.createdAt).toISOString().slice(0, 10) : obj.lastContact,
        followUpDue: obj.followUpDue,
        notes: obj.notes,
        followUps: obj.followUps.map((f: { _id?: { toString(): string }; date: string; channel: string; outcome: string; done: boolean }) => ({
          id: f._id?.toString() ?? '',
          date: f.date,
          channel: f.channel,
          outcome: f.outcome,
          done: f.done,
        })),
        internalNotes: obj.internalNotes.map((n: { _id?: { toString(): string }; author: string; date: string; body: string }) => ({
          id: n._id?.toString() ?? '',
          author: n.author,
          date: n.date,
          body: n.body,
        })),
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
    const deleted = await ClientModel.findOneAndDelete({ _id: id, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Client not found.', 404)

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted client',
      target: deleted.company,
      type: 'client',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
