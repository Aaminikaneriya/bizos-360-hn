'use client'

import { useMemo, useState } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { usePersistentState } from '@/lib/use-persistent-state'
import { KpiCard } from '@/components/dashboard/kpi-card'
import type { Kpi } from '@/lib/dashboard-data'
import { getManager, initialClients, TODAY, type Client } from '@/lib/crm-data'
import type { ClientAction } from './client-actions-menu'
import { ClientDetailsSheet } from './client-details-sheet'
import { defaultFilters, ClientFilters, type Filters } from './client-filters'
import { ClientFormDialog, type ClientFormValues } from './client-form-dialog'
import { ClientsTable } from './clients-table'
import { CrmHeader } from './crm-header'

function buildKpis(clients: Client[]): Kpi[] {
  const active = clients.filter((c) => c.status === 'Active').length
  const leads = clients.filter((c) => c.status === 'New').length
  const followUps = clients.filter((c) => c.followUpDue && c.followUpDue <= TODAY).length
  return [
    {
      id: 'total',
      label: 'Total Clients',
      value: String(clients.length),
      delta: 6.4,
      deltaLabel: `${clients.filter((c) => c.createdAt >= '2026-12-01').length} added this month`,
      icon: 'clients',
      trend: [9, 10, 10, 11, 12, 12, 13, 14, 14, clients.length],
    },
    {
      id: 'active',
      label: 'Active Clients',
      value: String(active),
      delta: 4.2,
      deltaLabel: 'Under active engagement',
      icon: 'active',
      trend: [3, 3, 4, 4, 4, 5, 5, 5, 5, active],
    },
    {
      id: 'leads',
      label: 'New Leads',
      value: String(leads),
      delta: 18.5,
      deltaLabel: 'Awaiting first contact',
      icon: 'leads',
      trend: [1, 0, 1, 2, 1, 2, 1, 2, 2, leads],
    },
    {
      id: 'followups',
      label: 'Follow-ups Due',
      value: String(followUps),
      delta: -12.0,
      deltaLabel: 'Due today or overdue',
      icon: 'followups',
      trend: [6, 5, 6, 5, 4, 5, 4, 3, 4, followUps],
    },
  ]
}

function toCsv(clients: Client[]) {
  const header = ['Name', 'Company', 'Email', 'Phone', 'Type', 'Status', 'Manager', 'Last contact']
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`
  const rows = clients.map((c) =>
    [c.name, c.company, c.email, c.phone, c.type, c.status, getManager(c.managerId).name, c.lastContact].map(escape).join(','),
  )
  return [header.join(','), ...rows].join('\n')
}

export function CrmWorkspace() {
  const [clients, setClients] = usePersistentState<Client[]>('bizos_clients_v1', initialClients)
  const [filters, setFilters] = useState<Filters>(defaultFilters)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Client | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast((t) => (t === message ? null : t)), 3200)
  }

  const kpis = useMemo(() => buildKpis(clients), [clients])

  const statusCounts = useMemo(
    () => clients.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {}),
    [clients],
  )

  const visible = useMemo(() => {
    const q = filters.query.trim().toLowerCase()
    const list = clients.filter(
      (c) =>
        (filters.status === 'all' || c.status === filters.status) &&
        (filters.type === 'all' || c.type === filters.type) &&
        (!q || [c.name, c.email, c.company].some((field) => field.toLowerCase().includes(q))),
    )
    return [...list].sort((a, b) => {
      if (filters.sort === 'name') return a.name.localeCompare(b.name)
      const diff = a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
      return filters.sort === 'oldest' ? diff : -diff
    })
  }, [clients, filters])

  const detailsClient = clients.find((c) => c.id === detailsId) ?? null

  const updateClient = (id: string, patch: Partial<Client>) =>
    setClients((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)))

  function openAdd() {
    setEditing(null)
    setFormOpen(true)
  }

  function openEdit(client: Client) {
    setDetailsId(null)
    setEditing(client)
    setFormOpen(true)
  }

  function handleSubmit(values: ClientFormValues) {
    if (editing) {
      updateClient(editing.id, values)
      notify(`${values.name} updated`)
    } else {
      const nextNumber = Math.max(...clients.map((c) => Number(c.id.split('-')[1]) || 0), 1000) + 1
      const created: Client = {
        ...values,
        id: `c-${nextNumber}`,
        industry: '—',
        website: '—',
        employees: '—',
        annualValue: 0,
        lastContact: TODAY,
        createdAt: TODAY,
      }
      setClients((list) => [created, ...list])
      setFilters((f) => ({ ...defaultFilters, sort: f.sort }))
      setHighlightId(created.id)
      window.setTimeout(() => setHighlightId(null), 2400)
      notify(`${values.name} added to clients`)
    }
    setFormOpen(false)
  }

  async function handleAction(client: Client, action: ClientAction) {
    switch (action.kind) {
      case 'view':
        setDetailsId(client.id)
        break
      case 'edit':
        openEdit(client)
        break
      case 'log-contact':
        updateClient(client.id, { lastContact: TODAY, followUpDue: undefined })
        notify(`Contact logged for ${client.name}`)
        break
      case 'status':
        updateClient(client.id, { status: action.status })
        notify(`${client.name} moved to ${action.status}`)
        break
      case 'copy-email':
        try {
          await navigator.clipboard.writeText(client.email)
          notify('Email copied to clipboard')
        } catch {
          notify('Could not access clipboard')
        }
        break
      case 'delete':
        if (window.confirm(`Delete ${client.name} from your clients? This cannot be undone.`)) {
          setClients((list) => list.filter((c) => c.id !== client.id))
          notify(`${client.name} deleted`)
        }
        break
    }
  }

  function handleExport() {
    const blob = new Blob([toCsv(visible)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `bizos-clients-${TODAY}.csv`
    link.click()
    URL.revokeObjectURL(url)
    notify(`Exported ${visible.length} clients`)
  }

  return (
    <>
      <CrmHeader onAddClient={openAdd} onExport={handleExport} exportCount={visible.length} />

      <section aria-label="Client metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, i) => (
          <KpiCard key={kpi.id} kpi={kpi} delay={60 + i * 50} />
        ))}
      </section>

      <ClientFilters
        filters={filters}
        onChange={setFilters}
        statusCounts={statusCounts}
        resultCount={visible.length}
        totalCount={clients.length}
      />

      <ClientsTable
        clients={visible}
        highlightId={highlightId}
        onOpen={(c) => setDetailsId(c.id)}
        onAction={handleAction}
        onReset={() => setFilters((f) => ({ ...defaultFilters, sort: f.sort }))}
      />

      <ClientFormDialog open={formOpen} onOpenChange={setFormOpen} editing={editing} onSubmit={handleSubmit} />
      <ClientDetailsSheet client={detailsClient} onOpenChange={(open) => !open && setDetailsId(null)} onEdit={openEdit} />

      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:bottom-6">
        {toast ? (
          <div className="reveal pointer-events-auto flex items-center gap-3 rounded-xl border border-border bg-card py-3 pr-2 pl-4 text-sm text-foreground shadow-(--shadow-lift)">
            <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
            {toast}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </>
  )
}
