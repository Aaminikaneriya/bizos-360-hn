import mongoose from 'mongoose'
import { ClientModel } from '@/lib/models/client'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { ApiError } from './api-response'
import { assertValidObjectId, ISO_DATE_RE } from './crm'

export { ISO_DATE_RE }

export type TeamMemberSummary = {
  id: string
  name: string
  initials: string
  role: string
}

export function makeCompanyInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'IN'
  )
}

export async function generateNextProjectCode(workspaceId: mongoose.Types.ObjectId | string) {
  const existing = await ProjectModel.find({ workspaceId }).select('code').lean()
  let maxNum = 112
  for (const row of existing) {
    const match = /^PRJ-(\d+)$/i.exec(String(row.code || ''))
    if (match) {
      const n = Number(match[1])
      if (Number.isFinite(n) && n > maxNum) maxNum = n
    }
  }
  return `PRJ-${maxNum + 1}`
}

export async function resolveOptionalWorkspaceClient(
  workspaceId: mongoose.Types.ObjectId | string,
  clientId: string | undefined | null,
) {
  if (!clientId) return null
  const objId = assertValidObjectId(clientId, 'client')
  const client = await ClientModel.findOne({ _id: objId, workspaceId })
  if (!client) {
    throw new ApiError('Selected client does not belong to this workspace.', 404)
  }
  return client
}

export async function resolveWorkspaceMembersList(
  workspaceId: mongoose.Types.ObjectId | string,
  memberIds: string[],
) {
  const uniqueIds = Array.from(new Set(memberIds.filter(Boolean)))
  if (uniqueIds.length === 0) return []
  const objectIds = uniqueIds.map((id) => assertValidObjectId(id, 'team member'))
  const found = await MembershipModel.find({ _id: { $in: objectIds }, workspaceId }).lean()
  if (found.length !== objectIds.length) {
    throw new ApiError('One or more assigned team members do not belong to this workspace.', 400)
  }
  return found
}

export function serializeProject(
  p: Record<string, unknown> & { _id: { toString(): string } },
  memberMap?: Map<string, TeamMemberSummary>,
) {
  const managerId = p.managerId ? String(p.managerId) : ''
  const managerInfo = memberMap?.get(managerId)
  const rawTeamIds = Array.isArray(p.teamIds) ? p.teamIds.map((t) => String(t)) : []
  const teamMembers: TeamMemberSummary[] = rawTeamIds.map((tid) => {
    const m = memberMap?.get(tid)
    if (m) return m
    return { id: tid, name: 'Team member', initials: 'TM', role: 'Member' }
  })
  const clientName = String(p.clientName || 'Internal')

  return {
    id: p._id.toString(),
    slug: String(p.slug || p._id.toString()),
    code: String(p.code || ''),
    name: String(p.name || ''),
    clientId: p.clientId ? String(p.clientId) : '',
    clientName,
    clientInitials: makeCompanyInitials(clientName),
    description: String(p.description || ''),
    managerId,
    managerName: managerInfo?.name || String(p.managerName || 'Unassigned'),
    managerInitials: managerInfo?.initials || makeCompanyInitials(String(p.managerName || 'UN')),
    teamIds: rawTeamIds,
    teamMembers,
    startDate: String(p.startDate || ''),
    deadline: String(p.deadline || ''),
    budget: Number(p.budget || 0),
    spent: Number(p.spent || 0),
    priority: p.priority as 'urgent' | 'high' | 'medium' | 'low',
    status: p.status as 'planning' | 'active' | 'on_hold' | 'completed',
    progress: Number(p.progress || 0),
    milestones: Array.isArray(p.milestones)
      ? p.milestones.map((m: Record<string, unknown> & { _id?: { toString(): string } }) => ({
          id: m._id?.toString() || '',
          title: String(m.title || ''),
          date: String(m.date || ''),
          state: m.state as 'done' | 'current' | 'upcoming',
        }))
      : [],
    budgetLines: Array.isArray(p.budgetLines)
      ? p.budgetLines.map((b: Record<string, unknown>) => ({
          label: String(b.label || ''),
          amount: Number(b.amount || 0),
        }))
      : [],
  }
}

export async function buildWorkspaceMemberMap(workspaceId: mongoose.Types.ObjectId | string) {
  const members = await MembershipModel.find({ workspaceId })
    .select('name initials jobTitle')
    .lean()
  const map = new Map<string, TeamMemberSummary>()
  for (const m of members) {
    map.set(m._id.toString(), {
      id: m._id.toString(),
      name: m.name,
      initials: m.initials,
      role: m.jobTitle || 'Member',
    })
  }
  return map
}
