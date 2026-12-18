import { z } from 'zod'
import { ClientModel } from '@/lib/models/client'
import { LeadModel } from '@/lib/models/lead'
import { MembershipModel } from '@/lib/models/membership'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import {
  ISO_DATE_RE,
  assertValidObjectId,
  generateNextClientCode,
  resolveWorkspaceMember,
  serializeClient,
  syncClientFollowUpNotification,
} from '@/lib/server/crm'
import { assertPlanLimit } from '@/lib/server/plan-limits'

const patchLeadSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  company: z.string().trim().min(1).max(140).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().max(40).optional(),
  source: z.string().trim().max(80).optional(),
  status: z.enum(['New', 'Contacted', 'Qualified', 'Converted', 'Lost']).optional(),
  estimatedValue: z.number().min(0).optional(),
  ownerId: z.string().optional(),
  followUpDue: z.string().regex(ISO_DATE_RE).optional().or(z.literal('')),
  notes: z.string().trim().max(1500).optional(),
  convertToClient: z.boolean().optional(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const leadObjId = assertValidObjectId(id, 'lead')

    const lead = await LeadModel.findOne({ _id: leadObjId, workspaceId: ctx.workspace._id }).lean()
    if (!lead) throw new ApiError('Lead not found.', 404)

    return ok({
      lead: {
        id: lead._id.toString(),
        name: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone || '',
        source: lead.source || 'Inbound Website',
        status: lead.status,
        estimatedValue: Number(lead.estimatedValue || 0),
        ownerId: lead.ownerId?.toString() || '',
        ownerName: lead.ownerName || 'Unassigned',
        followUpDue: lead.followUpDue || '',
        notes: lead.notes || '',
        convertedClientId: lead.convertedClientId?.toString() || '',
        createdAt: lead.createdAt ? new Date(lead.createdAt).toISOString().slice(0, 10) : '',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const leadObjId = assertValidObjectId(id, 'lead')
    const parsed = patchLeadSchema.parse(await request.json())

    const lead = await LeadModel.findOne({ _id: leadObjId, workspaceId: ctx.workspace._id })
    if (!lead) throw new ApiError('Lead not found.', 404)

    if (parsed.name !== undefined) lead.name = parsed.name
    if (parsed.company !== undefined) lead.company = parsed.company
    if (parsed.email !== undefined) lead.email = parsed.email
    if (parsed.phone !== undefined) lead.phone = parsed.phone
    if (parsed.source !== undefined) lead.source = parsed.source
    if (parsed.status !== undefined) lead.status = parsed.status
    if (parsed.estimatedValue !== undefined) lead.estimatedValue = parsed.estimatedValue
    if (parsed.followUpDue !== undefined) lead.followUpDue = parsed.followUpDue
    if (parsed.notes !== undefined) lead.notes = parsed.notes

    if (parsed.ownerId) {
      const owner = await resolveWorkspaceMember(ctx.workspace._id, parsed.ownerId, ctx.membership)
      lead.ownerId = owner._id
      lead.ownerName = owner.name
    }

    let convertedClient = null
    if (parsed.convertToClient && !lead.convertedClientId) {
      await assertPlanLimit(ctx.workspace._id, 'clients')

      const existingClient = await ClientModel.findOne({ workspaceId: ctx.workspace._id, email: lead.email }).lean()
      if (existingClient) {
        throw new ApiError('A client with this email already exists in your workspace.', 409)
      }

      const ownerMember = lead.ownerId
        ? await MembershipModel.findOne({ _id: lead.ownerId, workspaceId: ctx.workspace._id })
        : null

      const todayIso = new Date().toISOString().slice(0, 10)
      const code = await generateNextClientCode(ctx.workspace._id)
      const followUpDue = lead.followUpDue || undefined

      convertedClient = await ClientModel.create({
        workspaceId: ctx.workspace._id,
        code,
        name: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        type: 'SMB',
        status: 'Converted',
        managerId: ownerMember?._id ?? ctx.membership._id,
        managerName: ownerMember?.name ?? (lead.ownerName || ctx.user.name),
        managerInitials: ownerMember?.initials ?? ctx.user.avatarInitials,
        annualValue: lead.estimatedValue,
        lastContact: todayIso,
        followUpDue,
        notes: lead.notes,
        followUps: followUpDue
          ? [{ date: followUpDue, channel: 'Call', outcome: 'Converted lead follow-up', done: false }]
          : [],
        internalNotes: lead.notes ? [{ author: ctx.user.name, date: todayIso, body: lead.notes }] : [],
      })

      lead.status = 'Converted'
      lead.convertedClientId = convertedClient._id

      if (followUpDue) {
        await syncClientFollowUpNotification({
          workspaceId: ctx.workspace._id,
          clientId: convertedClient._id.toString(),
          company: convertedClient.company,
          clientName: convertedClient.name,
          ownerId: convertedClient.managerId,
          ownerName: convertedClient.managerName,
          ownerInitials: convertedClient.managerInitials,
          followUpDue,
        })
      }

      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: 'converted lead to client',
        target: lead.company,
        type: 'client',
        metadata: { clientId: convertedClient._id.toString(), leadId: lead._id.toString() },
      })
    } else {
      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: parsed.status ? `moved lead to ${parsed.status}` : 'updated lead',
        target: `${lead.company} (${lead.name})`,
        type: 'client',
      })
    }

    await lead.save()
    return ok({
      lead: {
        id: lead._id.toString(),
        name: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
        status: lead.status,
        estimatedValue: lead.estimatedValue,
        ownerId: lead.ownerId?.toString() || '',
        ownerName: lead.ownerName,
        followUpDue: lead.followUpDue,
        notes: lead.notes,
        convertedClientId: lead.convertedClientId?.toString() || '',
        createdAt: lead.createdAt ? new Date(lead.createdAt).toISOString().slice(0, 10) : '',
      },
      convertedClientId: convertedClient?._id.toString() || null,
      convertedClient: convertedClient
        ? serializeClient(convertedClient.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } })
        : null,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const leadObjId = assertValidObjectId(id, 'lead')

    const deleted = await LeadModel.findOneAndDelete({ _id: leadObjId, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Lead not found.', 404)

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted lead',
      target: `${deleted.company} (${deleted.name})`,
      type: 'client',
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
