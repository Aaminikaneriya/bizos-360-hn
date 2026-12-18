'use client'

import {
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Circle,
  FileText,
  Globe,
  Mail,
  MapPin,
  MessageSquareText,
  PencilLine,
  Phone,
  Users,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { apiFetch } from '@/lib/client/api'
import {
  daysBetween,
  formatCurrency,
  formatDate,
  getTodayIso,
  type CrmClient,
  type CrmClientActivity,
  type CrmClientDealSummary,
  type CrmClientDetailPayload,
  type CrmClientProject,
} from '@/lib/crm-types'
import { cn } from '@/lib/utils'
import { ClientAvatar, StatusBadge } from './status-badge'

const tabs = ['Overview', 'Activity', 'Projects', 'Follow-ups', 'Notes'] as const
type Tab = (typeof tabs)[number]

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">{children}</h3>
}

function InfoRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="text-sm break-words text-foreground">{children}</span>
      </div>
    </div>
  )
}

function OverviewTab({ client }: { client: CrmClient }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Annual value', value: formatCurrency(client.annualValue) },
          { label: 'Client since', value: formatDate(client.createdAt, true) },
          { label: 'Days since contact', value: String(Math.max(0, daysBetween(client.lastContact, getTodayIso()))) },
        ].map((s) => (
          <div key={s.label} className="flex flex-col gap-1 rounded-xl border border-border bg-muted/40 p-3">
            <span className="text-[11px] leading-tight text-muted-foreground">{s.label}</span>
            <span className="text-sm font-semibold text-foreground tabular-nums">{s.value}</span>
          </div>
        ))}
      </div>

      <section className="flex flex-col gap-1">
        <SectionTitle>Contact information</SectionTitle>
        <div className="divide-y divide-border">
          <InfoRow icon={Mail} label="Email">
            <a href={`mailto:${client.email}`} className="text-primary hover:underline">
              {client.email}
            </a>
          </InfoRow>
          <InfoRow icon={Phone} label="Phone">
            {client.phone ? (
              <a href={`tel:${client.phone.replace(/[^\d+]/g, '')}`} className="tabular-nums hover:text-primary">
                {client.phone}
              </a>
            ) : (
              '—'
            )}
          </InfoRow>
          <InfoRow icon={MapPin} label="Address">
            {client.address || '—'}
          </InfoRow>
        </div>
      </section>

      <section className="flex flex-col gap-1">
        <SectionTitle>Company information</SectionTitle>
        <div className="divide-y divide-border">
          <InfoRow icon={Building2} label="Company">
            {client.company} · {client.type}
          </InfoRow>
          <InfoRow icon={Globe} label="Industry &amp; website">
            {client.industry || '—'} · {client.website || '—'}
          </InfoRow>
          <InfoRow icon={Users} label="Employees">
            {client.employees || '—'}
          </InfoRow>
          <InfoRow icon={CalendarClock} label="Account manager">
            {client.managerName || 'Unassigned'}
          </InfoRow>
        </div>
      </section>
    </div>
  )
}

function ActivityTab({ activity, loading }: { activity: CrmClientActivity[]; loading: boolean }) {
  if (loading) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Loading client activity…</p>
  }
  if (activity.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        No recorded CRM activity for this client yet.
      </p>
    )
  }
  return (
    <ol className="flex flex-col">
      {activity.map((event, i) => (
        <li key={event.id} className="relative flex gap-3 pb-6 last:pb-0">
          {i < activity.length - 1 ? (
            <span aria-hidden="true" className="absolute top-9 bottom-1 left-4 w-px bg-border" />
          ) : null}
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-[10px] font-semibold text-primary">
            {event.actorInitials || <FileText className="size-3.5" aria-hidden="true" />}
          </span>
          <div className="flex flex-col gap-0.5 pt-1">
            <p className="text-sm text-foreground">
              <strong className="font-semibold">{event.actorName}</strong> {event.action} ·{' '}
              <span className="text-muted-foreground">{event.target}</span>
            </p>
            <time dateTime={event.createdAt} className="font-mono text-[11px] text-muted-foreground">
              {formatDate(event.createdAt)}
            </time>
          </div>
        </li>
      ))}
    </ol>
  )
}

const projectStatusLabel: Record<string, { label: string; style: string }> = {
  planning: { label: 'Planning', style: 'bg-card text-foreground ring-1 ring-border' },
  active: { label: 'Active', style: 'bg-secondary text-primary' },
  on_hold: { label: 'On hold', style: 'bg-gold-soft text-gold-foreground' },
  completed: { label: 'Completed', style: 'bg-muted text-muted-foreground' },
}

function ProjectsTab({
  projects,
  deals,
  loading,
}: {
  projects: CrmClientProject[]
  deals: CrmClientDealSummary[]
  loading: boolean
}) {
  if (loading) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Loading linked projects…</p>
  }
  if (projects.length === 0 && deals.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        No projects or deals linked to this client yet.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {projects.length > 0 ? (
        <div className="flex flex-col gap-2">
          <SectionTitle>Linked Projects ({projects.length})</SectionTitle>
          <ul className="flex flex-col gap-3">
            {projects.map((p) => {
              const st = projectStatusLabel[p.status] ?? { label: p.status, style: 'bg-muted text-foreground' }
              return (
                <li key={p.id}>
                  <Link
                    href={`/projects/${p.slug}`}
                    className="flex flex-col gap-3 rounded-xl border border-border p-4 transition-colors hover:border-primary/30 hover:bg-secondary/20"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] text-muted-foreground">{p.code}</p>
                        <p className="text-sm font-semibold text-foreground">{p.name}</p>
                      </div>
                      <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap', st.style)}>
                        {st.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div
                        role="progressbar"
                        aria-valuenow={p.progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${p.name} progress`}
                        className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                      >
                        <div
                          className={cn('h-full rounded-full', p.status === 'on_hold' ? 'bg-gold' : 'bg-primary')}
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">{p.progress}%</span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      {deals.length > 0 ? (
        <div className="flex flex-col gap-2">
          <SectionTitle>Associated Deals ({deals.length})</SectionTitle>
          <ul className="flex flex-col gap-2.5">
            {deals.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary">
                    <BriefcaseBusiness className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{d.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Stage: {d.stage} · {d.probability}% prob.
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                  {formatCurrency(d.value, d.currency)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

function FollowUpsTab({
  client,
  canEdit,
  onAddFollowUp,
  onToggleFollowUp,
}: {
  client: CrmClient
  canEdit: boolean
  onAddFollowUp: (payload: { date: string; channel: 'Call' | 'Email' | 'Meeting'; outcome: string }) => Promise<void>
  onToggleFollowUp: (followUpId: string) => Promise<void>
}) {
  const [date, setDate] = useState(getTodayIso)
  const [channel, setChannel] = useState<'Call' | 'Email' | 'Meeting'>('Call')
  const [outcome, setOutcome] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const todayIso = getTodayIso()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!date || outcome.trim().length < 2) {
      setError('Enter a follow-up date and brief goal.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onAddFollowUp({ date, channel, outcome: outcome.trim() })
      setOutcome('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule follow-up.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {canEdit ? (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 rounded-xl border border-border bg-muted/40 p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <CalendarPlus className="size-3.5 text-primary" aria-hidden="true" />
            Schedule follow-up reminder
          </div>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground focus:border-primary/40 focus:outline-none"
            />
            <Select value={channel} onValueChange={(v) => v && setChannel(v as 'Call' | 'Email' | 'Meeting')}>
              <SelectTrigger className="h-9! bg-card text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Call">Call</SelectItem>
                <SelectItem value="Email">Email</SelectItem>
                <SelectItem value="Meeting">Meeting</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <input
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              placeholder="Next check-in agenda or renewal follow-up…"
              maxLength={240}
              className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 shrink-0 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? 'Adding…' : 'Schedule'}
            </button>
          </div>
        </form>
      ) : null}

      {client.followUps.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No follow-ups scheduled for this client.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {client.followUps.map((f) => {
            const overdue = !f.done && f.date < todayIso
            return (
              <li key={f.id} className="flex items-start gap-3 p-4">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => void onToggleFollowUp(f.id)}
                  aria-label={f.done ? 'Mark follow-up open' : 'Mark follow-up completed'}
                  className="mt-0.5 shrink-0 disabled:cursor-default"
                >
                  {f.done ? (
                    <CheckCircle2 className="size-4 text-primary" />
                  ) : (
                    <Circle className={cn('size-4', overdue ? 'text-destructive' : 'text-gold')} />
                  )}
                </button>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className={cn('text-sm', f.done ? 'text-muted-foreground line-through' : 'text-foreground')}>
                    {f.outcome}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {f.channel} · <time dateTime={f.date}>{formatDate(f.date)}</time>
                  </p>
                </div>
                {!f.done ? (
                  <span
                    className={cn(
                      'rounded-md px-2 py-0.5 font-mono text-[11px]',
                      overdue ? 'bg-destructive/10 text-destructive' : 'bg-gold-soft text-gold-foreground',
                    )}
                  >
                    {overdue ? 'Overdue' : 'Upcoming'}
                  </span>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function NotesTab({
  client,
  canEdit,
  onAddNote,
}: {
  client: CrmClient
  canEdit: boolean
  onAddNote: (body: string) => Promise<void>
}) {
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  return (
    <div className="flex flex-col gap-4">
      {canEdit ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const body = draft.trim()
            if (!body) return
            setSaving(true)
            setError('')
            try {
              await onAddNote(body)
              setDraft('')
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Unable to save note.')
            } finally {
              setSaving(false)
            }
          }}
          className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3 focus-within:border-primary/40"
        >
          <label htmlFor="new-note" className="sr-only">
            Add an internal note
          </label>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <textarea
            id="new-note"
            rows={2}
            maxLength={1000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add an internal note — only visible to your workspace team"
            className="resize-none bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!draft.trim() || saving}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:bg-primary/90 disabled:opacity-40"
            >
              {saving ? 'Saving…' : 'Add note'}
            </button>
          </div>
        </form>
      ) : null}

      {client.internalNotes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No internal notes recorded yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {client.internalNotes.map((n) => (
            <li key={n.id} className="flex flex-col gap-2 rounded-xl border border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <MessageSquareText className="size-3.5 text-gold-foreground" aria-hidden="true" />
                  {n.author}
                </span>
                <time dateTime={n.date} className="font-mono text-[11px] text-muted-foreground">
                  {formatDate(n.date, true)}
                </time>
              </div>
              <p className="text-sm leading-relaxed text-pretty text-foreground">{n.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

type ClientDetailsSheetProps = {
  client: CrmClient | null
  canEdit: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (client: CrmClient) => void
  onClientUpdated: (client: CrmClient) => void
  onNotify: (msg: string) => void
}

export function ClientDetailsSheet({
  client,
  canEdit,
  onOpenChange,
  onEdit,
  onClientUpdated,
  onNotify,
}: ClientDetailsSheetProps) {
  const [tab, setTab] = useState<Tab>('Overview')
  const [detail, setDetail] = useState<CrmClientDetailPayload | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const clientId = client?.id ?? null

  const loadDetail = useCallback(async (id: string) => {
    setLoadingDetail(true)
    try {
      const payload = await apiFetch<CrmClientDetailPayload>(`/api/clients/${id}`)
      setDetail(payload)
    } catch {
      setDetail(null)
    } finally {
      setLoadingDetail(false)
    }
  }, [])

  useEffect(() => {
    if (clientId) {
      setTab('Overview')
      void loadDetail(clientId)
    } else {
      setDetail(null)
    }
  }, [clientId, loadDetail])

  const activeClient = detail?.client && detail.client.id === client?.id ? detail.client : client

  async function patchActiveClient(payload: Record<string, unknown>, toastMessage: string) {
    if (!activeClient) return
    const res = await apiFetch<{ client: CrmClient }>(`/api/clients/${activeClient.id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
    onClientUpdated(res.client)
    await loadDetail(activeClient.id)
    onNotify(toastMessage)
  }

  return (
    <Sheet open={client !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 border-border p-0 sm:max-w-lg">
        {activeClient ? (
          <>
            <SheetHeader className="gap-4 border-b border-border px-6 pt-6 pb-0">
              <div className="flex items-start gap-4 pr-8">
                <ClientAvatar name={activeClient.name} size="lg" />
                <div className="flex min-w-0 flex-col gap-1.5">
                  <SheetTitle className="text-lg font-semibold tracking-tight">{activeClient.name}</SheetTitle>
                  <SheetDescription className="truncate text-sm text-muted-foreground">
                    {activeClient.company} · <span className="font-mono text-xs">{activeClient.code}</span>
                  </SheetDescription>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={activeClient.status} />
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => onEdit(activeClient)}
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium text-primary hover:bg-secondary"
                      >
                        <PencilLine className="size-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
              <div role="tablist" aria-label="Client sections" className="scrollbar-thin -mx-6 flex gap-1 overflow-x-auto px-6">
                {tabs.map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    id={`tab-${t}`}
                    aria-selected={tab === t}
                    aria-controls="client-tabpanel"
                    onClick={() => setTab(t)}
                    className={cn(
                      'relative shrink-0 px-3 pt-1 pb-3 text-sm font-medium transition-colors',
                      tab === t ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {t}
                    {tab === t ? (
                      <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" />
                    ) : null}
                  </button>
                ))}
              </div>
            </SheetHeader>
            <div
              id="client-tabpanel"
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
              className="scrollbar-thin flex-1 overflow-y-auto px-6 py-5"
            >
              {tab === 'Overview' ? <OverviewTab client={activeClient} /> : null}
              {tab === 'Activity' ? <ActivityTab activity={detail?.activity ?? []} loading={loadingDetail} /> : null}
              {tab === 'Projects' ? (
                <ProjectsTab
                  projects={detail?.projects ?? []}
                  deals={detail?.deals ?? []}
                  loading={loadingDetail}
                />
              ) : null}
              {tab === 'Follow-ups' ? (
                <FollowUpsTab
                  client={activeClient}
                  canEdit={canEdit}
                  onAddFollowUp={(f) => patchActiveClient({ addFollowUp: f }, 'Follow-up scheduled & reminder synced')}
                  onToggleFollowUp={(followUpId) =>
                    patchActiveClient({ toggleFollowUpId: followUpId }, 'Follow-up status updated')
                  }
                />
              ) : null}
              {tab === 'Notes' ? (
                <NotesTab
                  key={activeClient.id}
                  client={activeClient}
                  canEdit={canEdit}
                  onAddNote={(body) => patchActiveClient({ addNote: body }, 'Note saved to client record')}
                />
              ) : null}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
