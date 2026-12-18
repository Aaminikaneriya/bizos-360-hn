'use client'

import { ArrowRightCircle, Eye, Mail, PencilLine, Phone, Search, Trash2, UserCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { apiFetch } from '@/lib/client/api'
import {
  formatCurrency,
  leadPipelineStatuses,
  type CrmClient,
  type CrmLead,
  type CrmMemberOption,
  type LeadPipelineStatus,
} from '@/lib/crm-types'
import { cn } from '@/lib/utils'
import { CrmConfirmDialog } from './crm-confirm-dialog'

const leadStatusBadge: Record<LeadPipelineStatus, string> = {
  New: 'bg-gold-soft text-gold-foreground',
  Contacted: 'bg-muted text-foreground',
  Qualified: 'bg-secondary text-primary',
  Converted: 'bg-primary text-primary-foreground',
  Lost: 'bg-destructive/10 text-destructive',
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

type LeadsViewProps = {
  leads: CrmLead[]
  loading: boolean
  members: CrmMemberOption[]
  defaultOwnerId?: string
  canEdit: boolean
  formOpen: boolean
  onFormOpenChange: (open: boolean) => void
  onLeadsChange: (next: CrmLead[]) => void
  onConvertedClient: (client: CrmClient | null) => Promise<void> | void
  onNotify: (msg: string) => void
}

export function LeadsView({
  leads,
  loading,
  members,
  defaultOwnerId,
  canEdit,
  formOpen,
  onFormOpenChange,
  onLeadsChange,
  onConvertedClient,
  onNotify,
}: LeadsViewProps) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | LeadPipelineStatus>('all')
  const [editing, setEditing] = useState<CrmLead | null>(null)
  const [inspectLead, setInspectLead] = useState<CrmLead | null>(null)
  const [loadingInspect, setLoadingInspect] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<CrmLead | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [convertingId, setConvertingId] = useState<string | null>(null)

  // Form fields
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [source, setSource] = useState('Inbound Website')
  const [status, setStatus] = useState<LeadPipelineStatus>('New')
  const [estimatedValue, setEstimatedValue] = useState('0')
  const [ownerId, setOwnerId] = useState(defaultOwnerId || members[0]?.id || '')
  const [followUpDue, setFollowUpDue] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (formOpen && !editing) {
      setName('')
      setCompany('')
      setEmail('')
      setPhone('')
      setSource('Inbound Website')
      setStatus('New')
      setEstimatedValue('0')
      setOwnerId(defaultOwnerId || members[0]?.id || '')
      setFollowUpDue('')
      setNotes('')
      setFormError('')
    }
  }, [formOpen, editing, defaultOwnerId, members])

  function openCreate() {
    setEditing(null)
    onFormOpenChange(true)
  }

  function openEdit(lead: CrmLead) {
    setEditing(lead)
    setName(lead.name)
    setCompany(lead.company)
    setEmail(lead.email)
    setPhone(lead.phone)
    setSource(lead.source || 'Inbound Website')
    setStatus(lead.status)
    setEstimatedValue(String(lead.estimatedValue || 0))
    setOwnerId(lead.ownerId || defaultOwnerId || members[0]?.id || '')
    setFollowUpDue(lead.followUpDue || '')
    setNotes(lead.notes || '')
    setFormError('')
    onFormOpenChange(true)
  }

  async function openInspect(lead: CrmLead) {
    setInspectLead(lead)
    setLoadingInspect(true)
    try {
      const res = await apiFetch<{ lead: CrmLead }>(`/api/leads/${lead.id}`)
      setInspectLead(res.lead)
    } catch {
      // keep existing row snapshot if fetch fails
    } finally {
      setLoadingInspect(false)
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return leads.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false
      if (!q) return true
      return `${l.name} ${l.company} ${l.email} ${l.source}`.toLowerCase().includes(q)
    })
  }, [leads, query, statusFilter])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2 || !company.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Enter lead name, company, and a valid email address.')
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const payload = {
        name: name.trim(),
        company: company.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        source: source.trim() || 'Inbound Website',
        status,
        estimatedValue: Math.max(0, Number(estimatedValue) || 0),
        ownerId: ownerId || undefined,
        followUpDue: followUpDue.trim(),
        notes: notes.trim(),
      }
      if (editing) {
        const res = await apiFetch<{ lead: CrmLead }>(`/api/leads/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        onLeadsChange(leads.map((l) => (l.id === editing.id ? res.lead : l)))
        onNotify(`${res.lead.name} updated`)
      } else {
        const res = await apiFetch<{ lead: CrmLead }>('/api/leads', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        onLeadsChange([res.lead, ...leads])
        onNotify(`${res.lead.name} added to leads`)
      }
      onFormOpenChange(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save lead.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleStatusChange(lead: CrmLead, nextStatus: LeadPipelineStatus) {
    try {
      const res = await apiFetch<{ lead: CrmLead }>(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      onLeadsChange(leads.map((l) => (l.id === lead.id ? res.lead : l)))
      if (inspectLead?.id === lead.id) setInspectLead(res.lead)
      onNotify(`${lead.name} moved to ${nextStatus}`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update lead status')
    }
  }

  async function handleConvert(lead: CrmLead) {
    setConvertingId(lead.id)
    try {
      const res = await apiFetch<{ lead: CrmLead; convertedClient: CrmClient | null }>(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ convertToClient: true }),
      })
      onLeadsChange(leads.map((l) => (l.id === lead.id ? res.lead : l)))
      if (inspectLead?.id === lead.id) setInspectLead(res.lead)
      await onConvertedClient(res.convertedClient)
      onNotify(`${lead.company} converted to a client`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to convert lead')
    } finally {
      setConvertingId(null)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await apiFetch(`/api/leads/${deleteTarget.id}`, { method: 'DELETE' })
      onLeadsChange(leads.filter((l) => l.id !== deleteTarget.id))
      if (inspectLead?.id === deleteTarget.id) setInspectLead(null)
      onNotify(`${deleteTarget.name} removed`)
      setDeleteTarget(null)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete lead')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search leads by name, company, email or source…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
          </div>
          {canEdit ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-muted sm:hidden"
            >
              Add Lead
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', ...leadPipelineStatuses] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium',
                statusFilter === st
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              {st === 'all' ? `All leads (${leads.length})` : st}
            </button>
          ))}
        </div>
      </section>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading workspace leads…</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">No leads match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Lead &amp; Company</th>
                  <th className="px-4 py-3.5 font-semibold">Source</th>
                  <th className="px-4 py-3.5 font-semibold">Est. Value</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-4 py-3.5 font-semibold">Owner</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((lead) => (
                  <tr key={lead.id} className="hover:bg-muted/25">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-foreground">{lead.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {lead.company} · {lead.email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground">{lead.source}</td>
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatCurrency(lead.estimatedValue)}
                    </td>
                    <td className="px-4 py-3.5">
                      {canEdit && lead.status !== 'Converted' ? (
                        <Select
                          value={lead.status}
                          onValueChange={(v) => v && handleStatusChange(lead, v as LeadPipelineStatus)}
                        >
                          <SelectTrigger className="h-8 w-36 bg-card text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {leadPipelineStatuses
                              .filter((s) => s !== 'Converted')
                              .map((s) => (
                                <SelectItem key={s} value={s} className="text-xs">
                                  {s}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', leadStatusBadge[lead.status])}>
                          {lead.status}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-foreground">{lead.ownerName}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openInspect(lead)}
                          aria-label={`View ${lead.name}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                        >
                          <Eye className="size-3.5" />
                          View
                        </button>
                        {canEdit && !lead.convertedClientId && lead.status !== 'Converted' ? (
                          <button
                            type="button"
                            disabled={convertingId === lead.id}
                            onClick={() => void handleConvert(lead)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-secondary px-2.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                          >
                            <ArrowRightCircle className="size-3.5" />
                            {convertingId === lead.id ? 'Converting…' : 'Convert'}
                          </button>
                        ) : null}
                        {canEdit ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(lead)}
                              aria-label={`Edit ${lead.name}`}
                              className="flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <PencilLine className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(lead)}
                              aria-label={`Delete ${lead.name}`}
                              className="flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
          onFormOpenChange(open)
        }}
      >
        <DialogContent className="flex flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-lg">
          <DialogHeader className="border-b border-border px-6 pt-6 pb-4">
            <DialogTitle className="text-lg font-semibold">{editing ? `Edit ${editing.name}` : 'Add New Lead'}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Capture an inbound or outbound prospect and assign an owner.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col gap-3.5 px-6 py-5">
            {formError ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {formError}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Full Name *</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Company *</label>
                <input value={company} onChange={(e) => setCompany(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Email *</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Phone</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Source</label>
                <input value={source} onChange={(e) => setSource(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Estimated Value (USD)</label>
                <input type="number" min="0" value={estimatedValue} onChange={(e) => setEstimatedValue(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Lead Status</label>
                <Select value={status} onValueChange={(v) => v && setStatus(v as LeadPipelineStatus)}>
                  <SelectTrigger className="h-10! bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {leadPipelineStatuses.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Owner</label>
                <Select
                  items={Object.fromEntries(members.map((m) => [m.id, m.name]))}
                  value={ownerId}
                  onValueChange={(v) => v && setOwnerId(v)}
                >
                  <SelectTrigger className="h-10! bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="text-xs font-semibold">Follow-up Due</label>
                <input type="date" value={followUpDue} onChange={(e) => setFollowUpDue(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="text-xs font-semibold">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={`${inputClass} h-auto resize-none py-2`}
                />
              </div>
            </div>

            <DialogFooter className="-mx-6 -mb-5 mt-2 rounded-b-2xl border-t border-border bg-muted/40 px-6 py-4">
              <button
                type="button"
                onClick={() => onFormOpenChange(false)}
                className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-9 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {submitting ? 'Saving…' : editing ? 'Save Changes' : 'Create Lead'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Sheet open={Boolean(inspectLead)} onOpenChange={(open) => !open && setInspectLead(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {inspectLead ? (
            <div className="flex flex-col gap-5 p-6">
              <SheetHeader className="p-0 text-left">
                <span className={cn('w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold', leadStatusBadge[inspectLead.status])}>
                  {inspectLead.status}
                </span>
                <SheetTitle className="mt-1 text-lg font-semibold">{inspectLead.name}</SheetTitle>
                <SheetDescription>{inspectLead.company} · {inspectLead.source}</SheetDescription>
              </SheetHeader>

              {loadingInspect ? (
                <p className="text-xs text-muted-foreground">Refreshing latest lead details…</p>
              ) : null}

              <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-background p-4 text-xs">
                <div>
                  <dt className="text-muted-foreground">Estimated Value</dt>
                  <dd className="mt-1 font-mono font-semibold text-foreground">{formatCurrency(inspectLead.estimatedValue)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Lead Owner</dt>
                  <dd className="mt-1 font-semibold text-foreground">{inspectLead.ownerName}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="mt-1 flex items-center gap-1.5 text-foreground">
                    <Mail className="size-3.5 text-muted-foreground" />
                    {inspectLead.email}
                  </dd>
                </div>
                {inspectLead.phone ? (
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">Phone</dt>
                    <dd className="mt-1 flex items-center gap-1.5 text-foreground">
                      <Phone className="size-3.5 text-muted-foreground" />
                      {inspectLead.phone}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {inspectLead.notes ? (
                <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm leading-relaxed text-foreground">
                  {inspectLead.notes}
                </div>
              ) : null}

              {canEdit && !inspectLead.convertedClientId && inspectLead.status !== 'Converted' ? (
                <button
                  type="button"
                  disabled={convertingId === inspectLead.id}
                  onClick={() => void handleConvert(inspectLead)}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  <UserCheck className="size-4" />
                  {convertingId === inspectLead.id ? 'Converting…' : 'Convert to Client'}
                </button>
              ) : null}
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <CrmConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete lead ${deleteTarget?.name ?? ''}?`}
        description={`This permanently removes ${deleteTarget?.name ?? 'this lead'} (${deleteTarget?.company ?? ''}) from your workspace.`}
        confirmLabel="Delete Lead"
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}
