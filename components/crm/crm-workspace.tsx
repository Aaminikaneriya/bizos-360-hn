'use client'

import { CheckCircle2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { KpiCard } from '@/components/dashboard/kpi-card'
import { apiFetch } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import {
  getTodayIso,
  type CrmClient,
  type CrmDeal,
  type CrmLead,
  type CrmMemberOption,
} from '@/lib/crm-types'
import type { Kpi } from '@/lib/dashboard-data'
import { cn } from '@/lib/utils'
import type { ClientAction } from './client-actions-menu'
import { ClientDetailsSheet } from './client-details-sheet'
import { ClientFilters, defaultFilters, type Filters } from './client-filters'
import { ClientFormDialog, type ClientFormValues } from './client-form-dialog'
import { ClientsTable } from './clients-table'
import { CrmConfirmDialog } from './crm-confirm-dialog'
import { CrmHeader, type CrmTab } from './crm-header'
import { DealsView } from './deals-view'
import { LeadsView } from './leads-view'

type ClientsApiResponse = {
  todayIso: string
  clients: CrmClient[]
  total: number
  allCount: number
  statusCounts: Record<string, number>
  summary: {
    totalClients: number
    activeClients: number
    newLeads: number
    followUpsDue: number
    addedThisMonth: number
    totalAnnualValue: number
  }
  page: number
  limit: number
  totalPages: number
}

function buildKpis(summary: ClientsApiResponse['summary'], openLeadCount: number): Kpi[] {
  const newLeadTotal = Math.max(summary.newLeads, openLeadCount)
  return [
    {
      id: 'total',
      label: 'Total Clients',
      value: String(summary.totalClients),
      delta: summary.addedThisMonth > 0 ? 6.4 : 0,
      deltaLabel: `${summary.addedThisMonth} added this month`,
      icon: 'clients',
      trend: [0, 0, 0, 0, summary.totalClients, summary.totalClients],
    },
    {
      id: 'active',
      label: 'Active Clients',
      value: String(summary.activeClients),
      delta: summary.totalClients ? Math.round((summary.activeClients / summary.totalClients) * 100) : 0,
      deltaLabel: 'Under active engagement',
      icon: 'active',
      trend: [0, 0, 0, 0, summary.activeClients, summary.activeClients],
    },
    {
      id: 'leads',
      label: 'Open Leads',
      value: String(newLeadTotal),
      delta: newLeadTotal > 0 ? 12.0 : 0,
      deltaLabel: 'In qualification pipeline',
      icon: 'leads',
      trend: [0, 0, 0, 0, newLeadTotal, newLeadTotal],
    },
    {
      id: 'followups',
      label: 'Follow-ups Due',
      value: String(summary.followUpsDue),
      delta: summary.followUpsDue > 0 ? -10.0 : 0,
      deltaLabel: 'Due today or overdue',
      icon: 'followups',
      trend: [0, 0, 0, 0, summary.followUpsDue, summary.followUpsDue],
    },
  ]
}

export function CrmWorkspace() {
  const { membership } = useSession()
  const [activeTab, setActiveTab] = useState<CrmTab>('clients')

  const [clients, setClients] = useState<CrmClient[]>([])
  const [allClientsForDeals, setAllClientsForDeals] = useState<CrmClient[]>([])
  const [leads, setLeads] = useState<CrmLead[]>([])
  const [deals, setDeals] = useState<CrmDeal[]>([])
  const [members, setMembers] = useState<CrmMemberOption[]>([])

  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({})
  const [allCount, setAllCount] = useState(0)
  const [totalFiltered, setTotalFiltered] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [summary, setSummary] = useState<ClientsApiResponse['summary']>({
    totalClients: 0,
    activeClients: 0,
    newLeads: 0,
    followUpsDue: 0,
    addedThisMonth: 0,
    totalAnnualValue: 0,
  })

  const [loadingClients, setLoadingClients] = useState(true)
  const [loadingSecondary, setLoadingSecondary] = useState(true)
  const [errorBanner, setErrorBanner] = useState('')

  const [filters, setFilters] = useState<Filters>(defaultFilters)
  const [formOpen, setFormOpen] = useState(false)
  const [leadFormOpen, setLeadFormOpen] = useState(false)
  const [dealFormOpen, setDealFormOpen] = useState(false)
  const [editing, setEditing] = useState<CrmClient | null>(null)
  const [detailsClient, setDetailsClient] = useState<CrmClient | null>(null)
  const [deleteClientTarget, setDeleteClientTarget] = useState<CrmClient | null>(null)
  const [deletingClient, setDeletingClient] = useState(false)
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const canEdit = Boolean(membership && ['Owner', 'Admin', 'Manager'].includes(membership.role))
  const canDeleteClient = Boolean(membership && ['Owner', 'Admin'].includes(membership.role))

  const notify = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast((t) => (t === message ? null : t)), 3200)
  }, [])

  const loadClients = useCallback(async (f: Filters, targetPage: number) => {
    setLoadingClients(true)
    setErrorBanner('')
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: '10',
        sort: f.sort,
      })
      if (f.query.trim()) params.set('q', f.query.trim())
      if (f.status !== 'all') params.set('status', f.status)
      if (f.type !== 'all') params.set('type', f.type)

      const res = await apiFetch<ClientsApiResponse>(`/api/clients?${params.toString()}`)
      setClients(res.clients)
      setTotalFiltered(res.total)
      setAllCount(res.allCount)
      setStatusCounts(res.statusCounts)
      setSummary(res.summary)
      setPage(res.page)
      setTotalPages(res.totalPages)
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to load workspace clients.')
    } finally {
      setLoadingClients(false)
    }
  }, [])

  const loadSecondaryData = useCallback(async () => {
    setLoadingSecondary(true)
    try {
      const [leadsRes, dealsRes, teamRes, allClientsRes] = await Promise.all([
        apiFetch<{ leads: CrmLead[] }>('/api/leads'),
        apiFetch<{ deals: CrmDeal[] }>('/api/deals'),
        apiFetch<{ members: CrmMemberOption[] }>('/api/team'),
        apiFetch<ClientsApiResponse>('/api/clients?limit=100'),
      ])
      setLeads(leadsRes.leads)
      setDeals(dealsRes.deals)
      setMembers(teamRes.members)
      setAllClientsForDeals(allClientsRes.clients)
    } catch (err) {
      setErrorBanner((prev) => prev || (err instanceof Error ? err.message : 'Unable to load CRM pipeline data.'))
    } finally {
      setLoadingSecondary(false)
    }
  }, [])

  useEffect(() => {
    void loadClients(filters, page)
  }, [filters, page, loadClients])

  useEffect(() => {
    void loadSecondaryData()
  }, [loadSecondaryData])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const clientParam = new URLSearchParams(window.location.search).get('client')
    if (clientParam) {
      apiFetch<{ client: CrmClient }>(`/api/clients/${clientParam}`)
        .then((res) => setDetailsClient(res.client))
        .catch(() => null)
    }
  }, [])

  const openLeadCount = useMemo(
    () => leads.filter((l) => l.status !== 'Converted' && l.status !== 'Lost').length,
    [leads],
  )
  const kpis = useMemo(() => buildKpis(summary, openLeadCount), [summary, openLeadCount])

  function handleFiltersChange(next: Filters) {
    setPage(1)
    setFilters(next)
  }

  function openAddForActiveTab() {
    if (activeTab === 'leads') {
      setLeadFormOpen(true)
      return
    }
    if (activeTab === 'deals') {
      setDealFormOpen(true)
      return
    }
    setEditing(null)
    setFormOpen(true)
  }

  function openEditClient(client: CrmClient) {
    setDetailsClient(null)
    setEditing(client)
    setFormOpen(true)
  }

  async function handleSubmitClient(values: ClientFormValues) {
    if (editing) {
      const res = await apiFetch<{ client: CrmClient }>(`/api/clients/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(values),
      })
      setClients((list) => list.map((c) => (c.id === editing.id ? res.client : c)))
      setAllClientsForDeals((list) => list.map((c) => (c.id === editing.id ? res.client : c)))
      notify(`${values.name} updated`)
      setFormOpen(false)
      await loadClients(filters, page)
    } else {
      const res = await apiFetch<{ client: CrmClient }>('/api/clients', {
        method: 'POST',
        body: JSON.stringify(values),
      })
      setFormOpen(false)
      setHighlightId(res.client.id)
      window.setTimeout(() => setHighlightId(null), 2400)
      notify(`${values.name} added to clients`)
      setPage(1)
      setFilters((f) => ({ ...defaultFilters, sort: f.sort }))
      await Promise.all([loadClients({ ...defaultFilters, sort: filters.sort }, 1), loadSecondaryData()])
    }
  }

  async function handleClientAction(client: CrmClient, action: ClientAction) {
    switch (action.kind) {
      case 'view':
        setDetailsClient(client)
        break
      case 'edit':
        openEditClient(client)
        break
      case 'log-contact':
        try {
          await apiFetch<{ client: CrmClient }>(`/api/clients/${client.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ lastContact: getTodayIso(), followUpDue: null }),
          })
          notify(`Contact logged for ${client.name}`)
          await loadClients(filters, page)
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Unable to log contact')
        }
        break
      case 'status':
        try {
          await apiFetch<{ client: CrmClient }>(`/api/clients/${client.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: action.status }),
          })
          notify(`${client.name} moved to ${action.status}`)
          await loadClients(filters, page)
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Unable to update status')
        }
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
        setDeleteClientTarget(client)
        break
    }
  }

  async function confirmDeleteClient() {
    if (!deleteClientTarget) return
    setDeletingClient(true)
    try {
      await apiFetch(`/api/clients/${deleteClientTarget.id}`, { method: 'DELETE' })
      if (detailsClient?.id === deleteClientTarget.id) setDetailsClient(null)
      notify(`${deleteClientTarget.name} deleted`)
      setDeleteClientTarget(null)
      await Promise.all([loadClients(filters, page), loadSecondaryData()])
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete client')
    } finally {
      setDeletingClient(false)
    }
  }

  async function handleExport() {
    try {
      const params = new URLSearchParams({ format: 'csv', sort: filters.sort })
      if (filters.query.trim()) params.set('q', filters.query.trim())
      if (filters.status !== 'all') params.set('status', filters.status)
      if (filters.type !== 'all') params.set('type', filters.type)

      const res = await fetch(`/api/clients?${params.toString()}`, { credentials: 'include' })
      if (!res.ok) throw new Error('Unable to export CSV')
      const csvText = await res.text()
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `bizos-clients-${getTodayIso()}.csv`
      link.click()
      URL.revokeObjectURL(url)
      notify(`Exported ${totalFiltered} matching clients`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to export clients')
    }
  }

  return (
    <>
      <CrmHeader
        activeTab={activeTab}
        canCreate={canEdit}
        onAdd={openAddForActiveTab}
        onExport={handleExport}
        exportCount={totalFiltered}
      />

      {errorBanner ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errorBanner}
        </div>
      ) : null}

      <section aria-label="Client metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, i) => (
          <KpiCard key={kpi.id} kpi={kpi} delay={60 + i * 50} />
        ))}
      </section>

      <div className="reveal flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="CRM sections" className="inline-flex rounded-xl border border-border bg-card p-1 shadow-(--shadow-card)">
          {[
            { id: 'clients', label: 'Clients', count: allCount },
            { id: 'leads', label: 'Leads', count: leads.length },
            { id: 'deals', label: 'Deals', count: deals.length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as CrmTab)}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors',
                activeTab === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums',
                  activeTab === tab.id ? 'bg-primary-foreground/15 text-primary-foreground' : 'bg-muted text-muted-foreground',
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {!canEdit && membership ? (
          <p className="text-xs text-muted-foreground">
            Read-only CRM access ({membership.role} role)
          </p>
        ) : null}
      </div>

      {activeTab === 'clients' ? (
        <>
          <ClientFilters
            filters={filters}
            onChange={handleFiltersChange}
            statusCounts={statusCounts}
            resultCount={clients.length}
            totalCount={allCount}
          />

          <ClientsTable
            clients={clients}
            loading={loadingClients}
            highlightId={highlightId}
            canEdit={canEdit}
            canDelete={canDeleteClient}
            page={page}
            totalPages={totalPages}
            totalFiltered={totalFiltered}
            onPageChange={setPage}
            onOpen={(c) => setDetailsClient(c)}
            onAction={handleClientAction}
            onReset={() => handleFiltersChange({ ...defaultFilters, sort: filters.sort })}
          />
        </>
      ) : null}

      {activeTab === 'leads' ? (
        <LeadsView
          leads={leads}
          loading={loadingSecondary}
          members={members}
          defaultOwnerId={membership?.id}
          canEdit={canEdit}
          formOpen={leadFormOpen}
          onFormOpenChange={setLeadFormOpen}
          onLeadsChange={setLeads}
          onConvertedClient={async () => {
            await Promise.all([loadClients(filters, page), loadSecondaryData()])
          }}
          onNotify={notify}
        />
      ) : null}

      {activeTab === 'deals' ? (
        <DealsView
          deals={deals}
          loading={loadingSecondary}
          clients={allClientsForDeals}
          members={members}
          defaultOwnerId={membership?.id}
          canEdit={canEdit}
          formOpen={dealFormOpen}
          onFormOpenChange={setDealFormOpen}
          onDealsChange={setDeals}
          onNotify={notify}
        />
      ) : null}

      <ClientFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        members={members}
        defaultManagerId={membership?.id}
        onSubmit={handleSubmitClient}
      />

      <ClientDetailsSheet
        client={detailsClient}
        canEdit={canEdit}
        onOpenChange={(open) => !open && setDetailsClient(null)}
        onEdit={openEditClient}
        onClientUpdated={(updated) => {
          setClients((list) => list.map((c) => (c.id === updated.id ? updated : c)))
          setDetailsClient(updated)
          void loadClients(filters, page)
        }}
        onNotify={notify}
      />

      <CrmConfirmDialog
        open={Boolean(deleteClientTarget)}
        onOpenChange={(open) => !open && setDeleteClientTarget(null)}
        title={`Delete ${deleteClientTarget?.name ?? 'client'}?`}
        description={`This permanently deletes ${deleteClientTarget?.company ?? 'this client'} from your workspace and unlinks it from projects, deals, and invoices.`}
        confirmLabel="Delete Client"
        busy={deletingClient}
        onConfirm={confirmDeleteClient}
      />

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
