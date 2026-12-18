'use client'

import { BriefcaseBusiness, PencilLine, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch } from '@/lib/client/api'
import {
  dealStages,
  formatCurrency,
  formatDate,
  type CrmClient,
  type CrmDeal,
  type CrmMemberOption,
  type DealStage,
} from '@/lib/crm-types'
import { cn } from '@/lib/utils'
import { CrmConfirmDialog } from './crm-confirm-dialog'

const stageBadge: Record<DealStage, string> = {
  Discovery: 'bg-muted text-foreground',
  Proposal: 'bg-gold-soft text-gold-foreground',
  Negotiation: 'bg-secondary text-primary',
  Won: 'bg-primary text-primary-foreground',
  Lost: 'bg-destructive/10 text-destructive',
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

type DealsViewProps = {
  deals: CrmDeal[]
  loading: boolean
  clients: CrmClient[]
  members: CrmMemberOption[]
  defaultOwnerId?: string
  canEdit: boolean
  formOpen: boolean
  onFormOpenChange: (open: boolean) => void
  onDealsChange: (next: CrmDeal[]) => void
  onNotify: (msg: string) => void
}

export function DealsView({
  deals,
  loading,
  clients,
  members,
  defaultOwnerId,
  canEdit,
  formOpen,
  onFormOpenChange,
  onDealsChange,
  onNotify,
}: DealsViewProps) {
  const [query, setQuery] = useState('')
  const [stageFilter, setStageFilter] = useState<'all' | DealStage>('all')
  const [editing, setEditing] = useState<CrmDeal | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CrmDeal | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Form fields
  const [title, setTitle] = useState('')
  const [clientId, setClientId] = useState('')
  const [company, setCompany] = useState('')
  const [stage, setStage] = useState<DealStage>('Discovery')
  const [value, setValue] = useState('25000')
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'GBP'>('USD')
  const [probability, setProbability] = useState('50')
  const [expectedCloseDate, setExpectedCloseDate] = useState('')
  const [ownerId, setOwnerId] = useState(defaultOwnerId || members[0]?.id || '')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (formOpen && !editing) {
      setTitle('')
      setClientId('')
      setCompany('')
      setStage('Discovery')
      setValue('25000')
      setCurrency('USD')
      setProbability('50')
      setExpectedCloseDate('')
      setOwnerId(defaultOwnerId || members[0]?.id || '')
      setNotes('')
      setFormError('')
    }
  }, [formOpen, editing, defaultOwnerId, members])

  function openCreate() {
    setEditing(null)
    onFormOpenChange(true)
  }

  function openEdit(deal: CrmDeal) {
    setEditing(deal)
    setTitle(deal.title)
    setClientId(deal.clientId || '')
    setCompany(deal.company)
    setStage(deal.stage)
    setValue(String(deal.value))
    setCurrency(deal.currency)
    setProbability(String(deal.probability))
    setExpectedCloseDate(deal.expectedCloseDate || '')
    setOwnerId(deal.ownerId || defaultOwnerId || members[0]?.id || '')
    setNotes(deal.notes || '')
    setFormError('')
    onFormOpenChange(true)
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return deals.filter((d) => {
      if (stageFilter !== 'all' && d.stage !== stageFilter) return false
      if (!q) return true
      return `${d.title} ${d.company} ${d.ownerName}`.toLowerCase().includes(q)
    })
  }, [deals, query, stageFilter])

  const pipelineTotals = useMemo(() => {
    let openValue = 0
    let weightedValue = 0
    let wonValue = 0
    for (const d of deals) {
      if (d.stage === 'Won') {
        wonValue += d.value
      } else if (d.stage !== 'Lost') {
        openValue += d.value
        weightedValue += (d.value * d.probability) / 100
      }
    }
    return { openValue, weightedValue: Math.round(weightedValue), wonValue }
  }, [deals])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const selectedClient = clients.find((c) => c.id === clientId)
    const effectiveCompany = selectedClient ? selectedClient.company : company.trim()
    if (title.trim().length < 2 || !effectiveCompany) {
      setFormError('Enter a deal title and select a client or company.')
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const payload = {
        title: title.trim(),
        company: effectiveCompany,
        clientId: clientId || undefined,
        stage,
        value: Math.max(0, Number(value) || 0),
        currency,
        probability: Math.min(100, Math.max(0, Number(probability) || 0)),
        expectedCloseDate: expectedCloseDate.trim(),
        ownerId: ownerId || undefined,
        notes: notes.trim(),
      }
      if (editing) {
        const res = await apiFetch<{ deal: CrmDeal }>(`/api/deals/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        onDealsChange(deals.map((d) => (d.id === editing.id ? res.deal : d)))
        onNotify(`${res.deal.title} updated`)
      } else {
        const res = await apiFetch<{ deal: CrmDeal }>('/api/deals', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        onDealsChange([res.deal, ...deals])
        onNotify(`${res.deal.title} added to pipeline`)
      }
      onFormOpenChange(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save deal.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleStageChange(deal: CrmDeal, nextStage: DealStage) {
    try {
      const res = await apiFetch<{ deal: CrmDeal }>(`/api/deals/${deal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: nextStage }),
      })
      onDealsChange(deals.map((d) => (d.id === deal.id ? res.deal : d)))
      onNotify(`${deal.title} moved to ${nextStage}`)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update deal stage')
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await apiFetch(`/api/deals/${deleteTarget.id}`, { method: 'DELETE' })
      onDealsChange(deals.filter((d) => d.id !== deleteTarget.id))
      onNotify(`${deleteTarget.title} deleted`)
      setDeleteTarget(null)
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete deal')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: 'Open Pipeline', value: formatCurrency(pipelineTotals.openValue), hint: 'Discovery through Negotiation' },
          { label: 'Weighted Forecast', value: formatCurrency(pipelineTotals.weightedValue), hint: 'Probability-adjusted' },
          { label: 'Closed Won', value: formatCurrency(pipelineTotals.wonValue), hint: 'Signed workspace deals' },
        ].map((card) => (
          <div key={card.label} className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
            <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">{card.value}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{card.hint}</p>
          </div>
        ))}
      </section>

      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search deals by title, company or owner…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
          </div>
          {canEdit ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3.5 text-xs font-semibold text-foreground hover:bg-muted sm:hidden"
            >
              Add Deal
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', ...dealStages] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium',
                stageFilter === st
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              {st === 'all' ? `All deals (${deals.length})` : st}
            </button>
          ))}
        </div>
      </section>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading pipeline deals…</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">No deals match your filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Deal &amp; Company</th>
                  <th className="px-4 py-3.5 font-semibold">Stage</th>
                  <th className="px-4 py-3.5 font-semibold">Value</th>
                  <th className="px-4 py-3.5 font-semibold">Probability</th>
                  <th className="px-4 py-3.5 font-semibold">Close Date</th>
                  <th className="px-4 py-3.5 font-semibold">Owner</th>
                  {canEdit ? <th className="px-5 py-3.5 text-right font-semibold">Actions</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((deal) => (
                  <tr key={deal.id} className="hover:bg-muted/25">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                          <BriefcaseBusiness className="size-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="font-semibold text-foreground">{deal.title}</p>
                          <p className="text-xs text-muted-foreground">{deal.company}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {canEdit ? (
                        <Select value={deal.stage} onValueChange={(v) => v && handleStageChange(deal, v as DealStage)}>
                          <SelectTrigger className="h-8 w-36 bg-card text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {dealStages.map((s) => (
                              <SelectItem key={s} value={s} className="text-xs">
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', stageBadge[deal.stage])}>
                          {deal.stage}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatCurrency(deal.value, deal.currency)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground tabular-nums">{deal.probability}%</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                      {deal.expectedCloseDate ? formatDate(deal.expectedCloseDate, true) : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-foreground">{deal.ownerName}</td>
                    {canEdit ? (
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(deal)}
                            aria-label={`Edit ${deal.title}`}
                            className="flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <PencilLine className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(deal)}
                            aria-label={`Delete ${deal.title}`}
                            className="flex size-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    ) : null}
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
            <DialogTitle className="text-lg font-semibold">{editing ? `Edit ${editing.title}` : 'Add New Deal'}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Track revenue opportunities linked to your workspace clients.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col gap-3.5 px-6 py-5">
            {formError ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {formError}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1 sm:col-span-2">
                <label className="text-xs font-semibold">Deal Title *</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Q1 Enterprise Retainer Expansion"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Linked Client (Optional)</label>
                <Select
                  items={{ __none: 'Manual company', ...Object.fromEntries(clients.map((c) => [c.id, c.company])) }}
                  value={clientId || '__none'}
                  onValueChange={(v) => {
                    const nextId = v === '__none' || !v ? '' : v
                    setClientId(nextId)
                    const match = clients.find((c) => c.id === nextId)
                    if (match) setCompany(match.company)
                  }}
                >
                  <SelectTrigger className="h-10! bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Manual company</SelectItem>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.company}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Company *</label>
                <input
                  value={company}
                  disabled={Boolean(clientId)}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Company name"
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Stage</label>
                <Select value={stage} onValueChange={(v) => v && setStage(v as DealStage)}>
                  <SelectTrigger className="h-10! bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {dealStages.map((s) => (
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

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Deal Value</label>
                <input type="number" min="0" value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Currency</label>
                <Select value={currency} onValueChange={(v) => v && setCurrency(v as 'USD' | 'EUR' | 'GBP')}>
                  <SelectTrigger className="h-10! bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Probability (%)</label>
                <input type="number" min="0" max="100" value={probability} onChange={(e) => setProbability(e.target.value)} className={inputClass} />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold">Expected Close Date</label>
                <input type="date" value={expectedCloseDate} onChange={(e) => setExpectedCloseDate(e.target.value)} className={inputClass} />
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
                {submitting ? 'Saving…' : editing ? 'Save Changes' : 'Create Deal'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CrmConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete deal ${deleteTarget?.title ?? ''}?`}
        description={`This permanently removes ${deleteTarget?.title ?? 'this deal'} from your workspace pipeline.`}
        confirmLabel="Delete Deal"
        busy={deleting}
        onConfirm={confirmDelete}
      />
    </>
  )
}
