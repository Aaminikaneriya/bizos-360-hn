import mongoose from 'mongoose'
import { ClientModel } from '@/lib/models/client'
import { MembershipModel, type MembershipDoc } from '@/lib/models/membership'
import { NotificationModel } from '@/lib/models/notification'
import { ApiError } from './api-response'

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function assertValidObjectId(id: string, label = 'resource') {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(`Invalid ${label} identifier.`, 400)
  }
  return new mongoose.Types.ObjectId(id)
}

export function serializeClient(doc: Record<string, unknown> & { _id: { toString(): string }; createdAt?: Date }) {
  return {
    id: doc._id.toString(),
    code: String(doc.code || ''),
    name: String(doc.name || ''),
    company: String(doc.company || ''),
    email: String(doc.email || ''),
    phone: String(doc.phone || ''),
    address: String(doc.address || ''),
    type: doc.type,
    status: doc.status,
    managerId: doc.managerId ? String(doc.managerId) : '',
    managerName: String(doc.managerName || 'Unassigned'),
    managerInitials: String(doc.managerInitials || 'TM'),
    industry: String(doc.industry || '—'),
    website: String(doc.website || '—'),
    employees: String(doc.employees || '—'),
    annualValue: Number(doc.annualValue || 0),
    lastContact: String(doc.lastContact || ''),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString().slice(0, 10) : String(doc.lastContact || ''),
    followUpDue: doc.followUpDue ? String(doc.followUpDue) : undefined,
    notes: String(doc.notes || ''),
    followUps: Array.isArray(doc.followUps)
      ? doc.followUps.map((f: Record<string, unknown> & { _id?: { toString(): string } }) => ({
          id: f._id?.toString() ?? '',
          date: String(f.date || ''),
          channel: f.channel,
          outcome: String(f.outcome || ''),
          done: Boolean(f.done),
        }))
      : [],
    internalNotes: Array.isArray(doc.internalNotes)
      ? doc.internalNotes.map((n: Record<string, unknown> & { _id?: { toString(): string } }) => ({
          id: n._id?.toString() ?? '',
          author: String(n.author || ''),
          date: String(n.date || ''),
          body: String(n.body || ''),
        }))
      : [],
  }
}

export async function generateNextClientCode(workspaceId: mongoose.Types.ObjectId | string) {
  const existing = await ClientModel.find({ workspaceId }).select('code').lean()
  let maxNum = 1042
  for (const row of existing) {
    const match = /^C-(\d+)$/i.exec(String(row.code || ''))
    if (match) {
      const n = Number(match[1])
      if (Number.isFinite(n) && n > maxNum) maxNum = n
    }
  }
  return `C-${maxNum + 1}`
}

export async function resolveWorkspaceMember(
  workspaceId: mongoose.Types.ObjectId | string,
  memberId: string | undefined,
  fallback: MembershipDoc,
): Promise<MembershipDoc> {
  if (!memberId) return fallback
  const objId = assertValidObjectId(memberId, 'team member')
  const member = (await MembershipModel.findOne({ _id: objId, workspaceId })) as MembershipDoc | null
  if (!member) {
    throw new ApiError('Assigned team member does not belong to this workspace.', 400)
  }
  return member
}

export async function resolveWorkspaceClient(
  workspaceId: mongoose.Types.ObjectId | string,
  clientId: string | undefined,
) {
  if (!clientId) return null
  const objId = assertValidObjectId(clientId, 'client')
  const client = await ClientModel.findOne({ _id: objId, workspaceId })
  if (!client) {
    throw new ApiError('Referenced client does not exist in this workspace.', 404)
  }
  return client
}

export async function syncClientFollowUpNotification(params: {
  workspaceId: mongoose.Types.ObjectId | string
  clientId: string
  company: string
  clientName: string
  ownerId?: mongoose.Types.ObjectId
  ownerName?: string
  ownerInitials?: string
  followUpDue?: string | null
  detailText?: string
}) {
  const href = `/clients?client=${params.clientId}`
  const todayIso = new Date().toISOString().slice(0, 10)

  if (!params.followUpDue) {
    await NotificationModel.updateMany(
      { workspaceId: params.workspaceId, category: 'client', href, actionState: 'open' },
      { $set: { actionState: 'resolved', read: true } },
    )
    return
  }

  const isOverdueOrToday = params.followUpDue <= todayIso
  const title = `Follow up with ${params.company}`
  const detail = params.detailText || `Contact: ${params.clientName} · Scheduled ${params.followUpDue}`
  const dueLabel = params.followUpDue === todayIso ? 'Today' : params.followUpDue < todayIso ? `Overdue (${params.followUpDue})` : params.followUpDue

  const existing = await NotificationModel.findOne({
    workspaceId: params.workspaceId,
    category: 'client',
    href,
    actionState: { $ne: 'resolved' },
  })

  if (existing) {
    existing.title = title
    existing.detail = detail
    existing.dueDate = params.followUpDue
    existing.dueLabel = dueLabel
    existing.priority = isOverdueOrToday ? 'high' : 'normal'
    existing.ownerId = params.ownerId
    existing.ownerName = params.ownerName || existing.ownerName
    existing.ownerInitials = params.ownerInitials || existing.ownerInitials
    existing.actionState = 'open'
    existing.read = false
    await existing.save()
    return
  }

  await NotificationModel.create({
    workspaceId: params.workspaceId,
    ownerId: params.ownerId,
    ownerName: params.ownerName || '',
    ownerInitials: params.ownerInitials || 'TM',
    title,
    detail,
    href,
    category: 'client',
    priority: isOverdueOrToday ? 'high' : 'normal',
    isActionItem: true,
    actionState: 'open',
    cta: 'Open client',
    dueLabel,
    dueDate: params.followUpDue,
    read: false,
  })
}
