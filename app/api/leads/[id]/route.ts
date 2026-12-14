import { z } from 'zod'
import { ClientModel } from '@/lib/models/client'
import { LeadModel } from '@/lib/models/lead'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

const patchLeadSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  company: z.string().trim().min(1).max(140).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().max(40).optional(),
  source: z.string().trim().max(80).optional(),
  status: z.enum(['New', 'Contacted', 'Qualified', 'Converted', 'Lost']).optional(),
  estimatedValue: z.number().min(0).optional(),
  followUpDue: z.string().optional(),
  notes: z.string().trim().max(1500).optional(),
  convertToClient: z.boolean().optional(),
})

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const parsed = patchLeadSchema.parse(await request.json())

    const lead = await LeadModel.findOne({ _id: id, workspaceId: ctx.workspace._id })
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

    let convertedClient = null
    if (parsed.convertToClient && !lead.convertedClientId) {
      const todayIso = new Date().toISOString().slice(0, 10)
      const count = await ClientModel.countDocuments({ workspaceId: ctx.workspace._id })
      convertedClient = await ClientModel.create({
        workspaceId: ctx.workspace._id,
        code: `C-${1043 + count}`,
        name: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        type: 'SMB',
        status: 'Converted',
        managerId: lead.ownerId ?? ctx.membership._id,
        managerName: lead.ownerName || ctx.user.name,
        managerInitials: ctx.user.avatarInitials,
        annualValue: lead.estimatedValue,
        lastContact: todayIso,
        followUpDue: lead.followUpDue || undefined,
        notes: lead.notes,
      })
      lead.status = 'Converted'
      lead.convertedClientId = convertedClient._id

      await logActivity({
        workspaceId: ctx.workspace._id,
        actorId: ctx.user._id,
        actorName: ctx.user.name,
        actorInitials: ctx.user.avatarInitials,
        action: 'converted lead to client',
        target: lead.company,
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
      },
      convertedClientId: convertedClient?._id.toString() || null,
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const deleted = await LeadModel.findOneAndDelete({ _id: id, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Lead not found.', 404)
    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
