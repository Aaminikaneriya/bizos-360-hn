import { z } from 'zod'
import { ActivityLogModel } from '@/lib/models/activity-log'
import { ClientModel } from '@/lib/models/client'
import { DealModel } from '@/lib/models/deal'
import { InvoiceModel } from '@/lib/models/invoice'
import { LeadModel } from '@/lib/models/lead'
import { NotificationModel } from '@/lib/models/notification'
import { ProjectModel } from '@/lib/models/project'
import { logActivity } from '@/lib/server/activity'
import { ApiError, handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import {
  ISO_DATE_RE,
  assertValidObjectId,
  resolveWorkspaceMember,
  serializeClient,
  syncClientFollowUpNotification,
} from '@/lib/server/crm'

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
  lastContact: z.string().regex(ISO_DATE_RE).optional(),
  followUpDue: z.string().regex(ISO_DATE_RE).nullable().optional().or(z.literal('')),
  notes: z.string().trim().max(2000).optional(),
  addNote: z.string().trim().min(1).max(1000).optional(),
  addFollowUp: z
    .object({
      date: z.string().regex(ISO_DATE_RE, 'Follow-up date must be YYYY-MM-DD.'),
      channel: z.enum(['Call', 'Email', 'Meeting']).default('Call'),
      outcome: z.string().trim().min(2, 'Enter a follow-up goal or note.').max(240),
    })
    .optional(),
  toggleFollowUpId: z.string().optional(),
})

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth()
    const { id } = await context.params
    const clientObjId = assertValidObjectId(id, 'client')

    const client = await ClientModel.findOne({ _id: clientObjId, workspaceId: ctx.workspace._id }).lean()
    if (!client) throw new ApiError('Client not found.', 404)

    const [projects, deals, activity] = await Promise.all([
      ProjectModel.find({ workspaceId: ctx.workspace._id, clientId: clientObjId })
        .select('code slug name status progress deadline budget spent')
        .sort({ updatedAt: -1 })
        .lean(),
      DealModel.find({ workspaceId: ctx.workspace._id, clientId: clientObjId })
        .select('title stage value currency probability expectedCloseDate')
        .sort({ updatedAt: -1 })
        .lean(),
      ActivityLogModel.find({
        workspaceId: ctx.workspace._id,
        type: 'client',
        $or: [{ 'metadata.clientId': id }, { target: client.company }],
      })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ])

    return ok({
      client: serializeClient(client as unknown as Record<string, unknown> & { _id: { toString(): string } }),
      projects: projects.map((p) => ({
        id: p._id.toString(),
        code: p.code,
        slug: p.slug,
        name: p.name,
        status: p.status,
        progress: p.progress,
        deadline: p.deadline,
        budget: p.budget,
        spent: p.spent,
      })),
      deals: deals.map((d) => ({
        id: d._id.toString(),
        title: d.title,
        stage: d.stage,
        value: d.value,
        currency: d.currency,
        probability: d.probability,
        expectedCloseDate: d.expectedCloseDate,
      })),
      activity: activity.map((a) => ({
        id: a._id.toString(),
        actorName: a.actorName,
        actorInitials: a.actorInitials,
        action: a.action,
        target: a.target,
        createdAt: a.createdAt ? new Date(a.createdAt).toISOString() : '',
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin', 'Manager'] })
    const { id } = await context.params
    const clientObjId = assertValidObjectId(id, 'client')
    const parsed = patchClientSchema.parse(await request.json())

    const client = await ClientModel.findOne({ _id: clientObjId, workspaceId: ctx.workspace._id })
    if (!client) throw new ApiError('Client not found.', 404)

    const todayIso = new Date().toISOString().slice(0, 10)

    if (parsed.email && parsed.email !== client.email) {
      const duplicate = await ClientModel.findOne({
        workspaceId: ctx.workspace._id,
        email: parsed.email,
        _id: { $ne: client._id },
      }).lean()
      if (duplicate) {
        throw new ApiError('Another client with this email already exists in your workspace.', 409)
      }
      client.email = parsed.email
    }

    if (parsed.name !== undefined) client.name = parsed.name
    if (parsed.company !== undefined) client.company = parsed.company
    if (parsed.phone !== undefined) client.phone = parsed.phone
    if (parsed.address !== undefined) client.address = parsed.address
    if (parsed.type !== undefined) client.type = parsed.type
    if (parsed.status !== undefined) client.status = parsed.status
    if (parsed.industry !== undefined) client.industry = parsed.industry
    if (parsed.website !== undefined) client.website = parsed.website
    if (parsed.employees !== undefined) client.employees = parsed.employees
    if (parsed.annualValue !== undefined) client.annualValue = parsed.annualValue
    if (parsed.lastContact !== undefined) client.lastContact = parsed.lastContact
    if (parsed.followUpDue !== undefined) client.followUpDue = parsed.followUpDue || undefined
    if (parsed.notes !== undefined) client.notes = parsed.notes

    if (parsed.managerId) {
      const manager = await resolveWorkspaceMember(ctx.workspace._id, parsed.managerId, ctx.membership)
      client.managerId = manager._id
      client.managerName = manager.name
      client.managerInitials = manager.initials
    }

    if (parsed.addNote) {
      client.internalNotes.unshift({ author: ctx.user.name, date: todayIso, body: parsed.addNote })
    }

    let latestFollowUpOutcome: string | undefined
    if (parsed.addFollowUp) {
      client.followUps.unshift({
        date: parsed.addFollowUp.date,
        channel: parsed.addFollowUp.channel,
        outcome: parsed.addFollowUp.outcome,
        done: false,
      })
      client.followUpDue = parsed.addFollowUp.date
      latestFollowUpOutcome = `${parsed.addFollowUp.channel}: ${parsed.addFollowUp.outcome}`
    }

    if (parsed.toggleFollowUpId) {
      const target = client.followUps.find(
        (f: { _id?: { toString(): string } }) => f._id?.toString() === parsed.toggleFollowUpId,
      )
      if (!target) {
        throw new ApiError('Follow-up entry not found.', 404)
      }
      target.done = !target.done
      const nextOpen = client.followUps
        .filter((f: { done: boolean }) => !f.done)
        .sort((a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date))[0]
      client.followUpDue = nextOpen ? nextOpen.date : undefined
    }

    await client.save()

    if (
      parsed.followUpDue !== undefined ||
      parsed.addFollowUp !== undefined ||
      parsed.toggleFollowUpId !== undefined
    ) {
      await syncClientFollowUpNotification({
        workspaceId: ctx.workspace._id,
        clientId: client._id.toString(),
        company: client.company,
        clientName: client.name,
        ownerId: client.managerId ?? ctx.membership._id,
        ownerName: client.managerName || ctx.user.name,
        ownerInitials: client.managerInitials || ctx.user.avatarInitials,
        followUpDue: client.followUpDue ?? null,
        detailText: latestFollowUpOutcome,
      })
    }

    const actionLabel = parsed.addNote
      ? 'added note on'
      : parsed.addFollowUp
        ? 'scheduled follow-up for'
        : parsed.toggleFollowUpId
          ? 'updated follow-up on'
          : parsed.status
            ? `moved client to ${parsed.status}`
            : 'updated client'

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: actionLabel,
      target: client.company,
      type: 'client',
      metadata: { clientId: client._id.toString() },
    })

    return ok({
      client: serializeClient(client.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } }),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireAuth({ roles: ['Owner', 'Admin'] })
    const { id } = await context.params
    const clientObjId = assertValidObjectId(id, 'client')

    const deleted = await ClientModel.findOneAndDelete({ _id: clientObjId, workspaceId: ctx.workspace._id })
    if (!deleted) throw new ApiError('Client not found.', 404)

    await Promise.all([
      ProjectModel.updateMany({ workspaceId: ctx.workspace._id, clientId: clientObjId }, { $unset: { clientId: 1 } }),
      InvoiceModel.updateMany({ workspaceId: ctx.workspace._id, clientId: clientObjId }, { $unset: { clientId: 1 } }),
      DealModel.updateMany({ workspaceId: ctx.workspace._id, clientId: clientObjId }, { $unset: { clientId: 1 } }),
      LeadModel.updateMany(
        { workspaceId: ctx.workspace._id, convertedClientId: clientObjId },
        { $unset: { convertedClientId: 1 } },
      ),
      NotificationModel.updateMany(
        { workspaceId: ctx.workspace._id, category: 'client', href: `/clients?client=${id}` },
        { $set: { actionState: 'resolved', read: true } },
      ),
    ])

    await logActivity({
      workspaceId: ctx.workspace._id,
      actorId: ctx.user._id,
      actorName: ctx.user.name,
      actorInitials: ctx.user.avatarInitials,
      action: 'deleted client',
      target: deleted.company,
      type: 'client',
      metadata: { clientId: id },
    })

    return ok({ deleted: true })
  } catch (err) {
    return handleApiError(err)
  }
}
