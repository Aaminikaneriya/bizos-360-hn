import { MembershipModel } from '@/lib/models/membership'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { requireAdminAuth } from '@/lib/server/admin-auth'
import { handleApiError, ok } from '@/lib/server/api-response'

export async function GET(request: Request) {
  try {
    await requireAdminAuth()
    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim().toLowerCase()
    const status = searchParams.get('status') || 'all'
    const verified = searchParams.get('verified') || 'all'

    const [users, memberships, workspaces] = await Promise.all([
      UserModel.find({}).sort({ createdAt: -1 }).lean(),
      MembershipModel.find({}).select('userId workspaceId role').lean(),
      WorkspaceModel.find({}).select('name').lean(),
    ])

    const wsNameById = new Map(workspaces.map((w) => [w._id.toString(), w.name]))
    const memByUserId = new Map<string, { workspaceId: string; role: string }>()
    for (const m of memberships) {
      if (m.userId && !memByUserId.has(m.userId.toString())) {
        memByUserId.set(m.userId.toString(), { workspaceId: m.workspaceId.toString(), role: m.role })
      }
    }

    const mapped = users.map((u) => {
      const mem = memByUserId.get(u._id.toString())
      const wsId = u.activeWorkspaceId?.toString() || mem?.workspaceId || ''
      return {
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        initials: u.avatarInitials || 'U',
        emailVerified: Boolean(u.emailVerified),
        registeredAt: u.createdAt ? new Date(u.createdAt).toISOString().slice(0, 10) : '',
        lastActiveAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString().slice(0, 10) : 'Never',
        workspaceName: wsNameById.get(wsId) || 'No Workspace',
        workspaceRole: (mem?.role || 'Owner') as 'Owner' | 'Admin' | 'Manager' | 'Employee',
        status: (u.status || 'active') as 'active' | 'suspended' | 'deactivated',
        country: u.country || u.location || 'Global',
      }
    })

    const filtered = mapped.filter((u) => {
      if (status !== 'all' && u.status !== status) return false
      if (verified === 'verified' && !u.emailVerified) return false
      if (verified === 'unverified' && u.emailVerified) return false
      if (!q) return true
      return `${u.name} ${u.email} ${u.workspaceName} ${u.country}`.toLowerCase().includes(q)
    })

    return ok({ users: filtered })
  } catch (err) {
    return handleApiError(err)
  }
}
