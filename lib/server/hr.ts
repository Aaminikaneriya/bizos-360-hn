import type mongoose from 'mongoose'
import {
  DEFAULT_LEAVE_ALLOWANCE,
  type ChecklistItem,
  type EmployeeDocumentItem,
  type HrDocumentCategory,
  type HrEmployeeStatus,
  type HrPermissions,
  type LeaveAllowance,
  type LeaveBalanceRow,
  type PerformanceReviewItem,
  type ReviewStatus,
} from '@/lib/hr-data'
import { EmployeeProfileModel, type EmployeeProfileDoc } from '@/lib/models/employee-profile'
import type { AuthContext } from './auth'

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function getHrPermissions(ctx: Pick<AuthContext, 'membership'>): HrPermissions {
  const role = ctx.membership.role
  const hasHrAccess = Boolean((ctx.membership as { hrAccess?: boolean }).hrAccess)

  if (role === 'Owner') {
    return {
      tier: 'ceo',
      canViewAll: true,
      canManageHr: true,
      canManageComp: true,
      canDelete: true,
      canApproveLeave: true,
      canReviewPerformance: true,
      canManageRoles: true,
    }
  }

  if (role === 'Admin' || hasHrAccess) {
    return {
      tier: 'hr',
      canViewAll: true,
      canManageHr: true,
      canManageComp: true,
      canDelete: true,
      canApproveLeave: true,
      canReviewPerformance: true,
      canManageRoles: role === 'Admin',
    }
  }

  if (role === 'Manager') {
    return {
      tier: 'manager',
      canViewAll: true,
      canManageHr: false,
      canManageComp: false,
      canDelete: false,
      canApproveLeave: true,
      canReviewPerformance: true,
      canManageRoles: false,
    }
  }

  return {
    tier: 'employee',
    canViewAll: false,
    canManageHr: false,
    canManageComp: false,
    canDelete: false,
    canApproveLeave: false,
    canReviewPerformance: false,
    canManageRoles: false,
  }
}

export async function generateNextEmployeeCode(workspaceId: mongoose.Types.ObjectId | string) {
  const rows = await EmployeeProfileModel.find({ workspaceId }).select('employeeCode').lean()
  let maxNum = 0
  for (const r of rows) {
    const m = /^EMP-(\d+)$/i.exec(String(r.employeeCode || ''))
    if (m) {
      const n = Number(m[1])
      if (Number.isFinite(n) && n > maxNum) maxNum = n
    }
  }
  return `EMP-${String(maxNum + 1).padStart(4, '0')}`
}

export async function ensureEmployeeProfile(
  workspaceId: mongoose.Types.ObjectId | string,
  member: {
    _id: mongoose.Types.ObjectId
    status?: string
    location?: string
    joinedAt?: Date | string
  },
): Promise<EmployeeProfileDoc> {
  const existing = (await EmployeeProfileModel.findOne({
    workspaceId,
    membershipId: member._id,
  })) as EmployeeProfileDoc | null

  if (existing) return existing

  const employeeCode = await generateNextEmployeeCode(workspaceId)
  const joinedIso = member.joinedAt
    ? new Date(member.joinedAt).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10)

  const workMode =
    member.status === 'Remote' || /remote/i.test(String(member.location || '')) ? 'Remote' : 'Hybrid'

  try {
    return (await EmployeeProfileModel.create({
      workspaceId,
      membershipId: member._id,
      employeeCode,
      employmentType: 'Full-time',
      workMode,
      joiningDate: joinedIso,
      leaveAllowance: { ...DEFAULT_LEAVE_ALLOWANCE },
    })) as EmployeeProfileDoc
  } catch (err) {
    // Handle concurrent creation race safely
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000) {
      const retry = (await EmployeeProfileModel.findOne({
        workspaceId,
        membershipId: member._id,
      })) as EmployeeProfileDoc | null
      if (retry) return retry
    }
    throw err
  }
}

export function computeLeaveBalances(
  allowance: Partial<LeaveAllowance> | undefined,
  leaves: { leaveType?: string; leaveStatus?: string; days?: number; startDate?: string }[],
  year = new Date().getUTCFullYear(),
): LeaveBalanceRow[] {
  const yearPrefix = `${year}-`
  const types: { key: keyof LeaveAllowance; label: LeaveBalanceRow['type'] }[] = [
    { key: 'annual', label: 'Annual' },
    { key: 'sick', label: 'Sick' },
    { key: 'personal', label: 'Personal' },
    { key: 'parental', label: 'Parental' },
  ]

  return types.map(({ key, label }) => {
    const allocated = Number(allowance?.[key] ?? DEFAULT_LEAVE_ALLOWANCE[key])
    const relevant = leaves.filter(
      (l) => l.leaveType === label && (!l.startDate || l.startDate.startsWith(yearPrefix)),
    )
    const used = relevant
      .filter((l) => l.leaveStatus === 'approved')
      .reduce((sum, l) => sum + Number(l.days || 0), 0)
    const pending = relevant
      .filter((l) => l.leaveStatus === 'pending')
      .reduce((sum, l) => sum + Number(l.days || 0), 0)

    return {
      type: label,
      allocated,
      used,
      pending,
      remaining: Math.max(0, allocated - used),
    }
  })
}

export function serializeChecklist(items: EmployeeProfileDoc['onboardingChecklist'] = []): ChecklistItem[] {
  return items.map((item) => ({
    id: item._id.toString(),
    title: item.title,
    category: item.category || 'General',
    dueDate: item.dueDate || '',
    completed: Boolean(item.completed),
    completedAt: item.completedAt || '',
    completedByName: item.completedByName || '',
  }))
}

export function serializeDocuments(docs: EmployeeProfileDoc['documents'] = []): EmployeeDocumentItem[] {
  return docs.map((d) => ({
    id: d._id.toString(),
    title: d.title,
    category: (d.category || 'Other') as HrDocumentCategory,
    filename: d.filename,
    url: d.url,
    mimeType: d.mimeType || 'application/pdf',
    size: Number(d.size || 0),
    uploadedByName: d.uploadedByName || 'Admin',
    uploadedAt: d.uploadedAt ? new Date(d.uploadedAt).toISOString().slice(0, 10) : '',
    expiryDate: d.expiryDate || '',
  }))
}

export function serializeReviews(
  reviews: EmployeeProfileDoc['performanceReviews'] = [],
): PerformanceReviewItem[] {
  return [...reviews]
    .sort((a, b) => String(b.reviewDate || '').localeCompare(String(a.reviewDate || '')))
    .map((r) => ({
      id: r._id.toString(),
      period: r.period,
      reviewerId: r.reviewerId ? r.reviewerId.toString() : '',
      reviewerName: r.reviewerName,
      rating: Number(r.rating || 0),
      goals: r.goals || '',
      strengths: r.strengths || '',
      improvements: r.improvements || '',
      status: (r.status || 'Submitted') as ReviewStatus,
      reviewDate: r.reviewDate || '',
    }))
}

export function averageRating(reviews: { rating?: number }[] = []): number | null {
  if (!reviews.length) return null
  const sum = reviews.reduce((acc, r) => acc + Number(r.rating || 0), 0)
  return Number((sum / reviews.length).toFixed(1))
}

export function onboardingProgress(items: { completed?: boolean }[] = []) {
  const total = items.length
  const completed = items.filter((i) => i.completed).length
  return {
    completed,
    total,
    pct: total > 0 ? Math.round((completed / total) * 100) : 0,
  }
}

export function normalizeHrStatus(status?: string): HrEmployeeStatus {
  if (
    status === 'Active' ||
    status === 'Remote' ||
    status === 'On Leave' ||
    status === 'Invited' ||
    status === 'Inactive' ||
    status === 'Resigned'
  ) {
    return status
  }
  return 'Active'
}
