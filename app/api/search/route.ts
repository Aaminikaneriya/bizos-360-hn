import { ClientModel } from '@/lib/models/client'
import { InvoiceModel } from '@/lib/models/invoice'
import { MembershipModel } from '@/lib/models/membership'
import { ProjectModel } from '@/lib/models/project'
import { TaskModel } from '@/lib/models/task'
import { handleApiError, ok } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const workspaceId = ctx.workspace._id
    const q = (new URL(request.url).searchParams.get('q') || '').trim()
    if (!q) return ok({ results: [] })

    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')

    const [clients, projects, tasks, invoices, members] = await Promise.all([
      ClientModel.find({ workspaceId, $or: [{ name: regex }, { company: regex }, { email: regex }] })
        .limit(5)
        .lean(),
      ProjectModel.find({ workspaceId, $or: [{ name: regex }, { code: regex }, { clientName: regex }] })
        .limit(5)
        .lean(),
      TaskModel.find({ workspaceId, $or: [{ title: regex }, { key: regex }, { projectName: regex }] })
        .limit(5)
        .lean(),
      InvoiceModel.find({ workspaceId, $or: [{ number: regex }, { clientCompany: regex }, { projectName: regex }] })
        .limit(5)
        .lean(),
      MembershipModel.find({ workspaceId, $or: [{ name: regex }, { jobTitle: regex }, { department: regex }] })
        .limit(5)
        .lean(),
    ])

    const results = [
      ...clients.map((c) => ({
        id: `cl-${c._id}`,
        group: 'Clients',
        title: c.company,
        subtitle: `${c.name} · ${c.status}`,
        href: '/clients',
      })),
      ...projects.map((p) => ({
        id: `pr-${p._id}`,
        group: 'Projects',
        title: p.name,
        subtitle: `${p.code} · ${p.progress}% complete`,
        href: `/projects/${p.slug}`,
      })),
      ...tasks.map((t) => ({
        id: `tk-${t._id}`,
        group: 'Tasks',
        title: t.title,
        subtitle: `${t.key} · ${t.projectName}`,
        href: '/tasks',
      })),
      ...invoices.map((i) => ({
        id: `inv-${i._id}`,
        group: 'Invoices',
        title: i.number,
        subtitle: `${i.clientCompany} · ${i.status}`,
        href: '/invoices',
      })),
      ...members.map((m) => ({
        id: `tm-${m._id}`,
        group: 'Team',
        title: m.name,
        subtitle: `${m.jobTitle} · ${m.department}`,
        href: '/team',
      })),
    ]

    return ok({ results })
  } catch (err) {
    return handleApiError(err)
  }
}
