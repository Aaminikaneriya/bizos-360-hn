'use client'

import { useState } from 'react'
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Circle,
  FileText,
  Globe,
  Mail,
  MapPin,
  MessageSquareText,
  PencilLine,
  Phone,
  PhoneCall,
  Receipt,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import {
  daysBetween,
  formatCurrency,
  formatDate,
  getClientDetail,
  getManager,
  TODAY,
  type Client,
  type TimelineEvent,
} from '@/lib/crm-data'
import { ClientAvatar, StatusBadge } from './status-badge'

const tabs = ['Overview', 'Activity', 'Projects', 'Follow-ups', 'Notes'] as const
type Tab = (typeof tabs)[number]

const timelineIcons: Record<TimelineEvent['kind'], LucideIcon> = {
  call: PhoneCall,
  email: Mail,
  meeting: Video,
  invoice: Receipt,
  note: FileText,
}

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

function OverviewTab({ client }: { client: Client }) {
  const manager = getManager(client.managerId)
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Annual value', value: formatCurrency(client.annualValue) },
          { label: 'Client since', value: formatDate(client.createdAt, true) },
          { label: 'Days since contact', value: String(daysBetween(client.lastContact, TODAY)) },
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
            <a href={`tel:${client.phone.replace(/[^\d+]/g, '')}`} className="tabular-nums hover:text-primary">
              {client.phone || '—'}
            </a>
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
          <InfoRow icon={Globe} label="Industry & website">
            {client.industry} · {client.website}
          </InfoRow>
          <InfoRow icon={Users} label="Employees">
            {client.employees}
          </InfoRow>
          <InfoRow icon={CalendarClock} label="Account manager">
            {manager.name}
          </InfoRow>
        </div>
      </section>
    </div>
  )
}

function ActivityTab({ client }: { client: Client }) {
  const { timeline } = getClientDetail(client)
  return (
    <ol className="flex flex-col">
      {timeline.map((event, i) => {
        const Icon = timelineIcons[event.kind]
        return (
          <li key={event.id} className="relative flex gap-3 pb-6 last:pb-0">
            {i < timeline.length - 1 ? (
              <span aria-hidden="true" className="absolute top-9 bottom-1 left-4 w-px bg-border" />
            ) : null}
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary">
              <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5 pt-1">
              <p className="text-sm text-foreground">{event.title}</p>
              <time dateTime={event.date} className="font-mono text-[11px] text-muted-foreground">
                {formatDate(event.date)}
              </time>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

const projectStatusStyle = {
  'On track': 'bg-secondary text-primary',
  'At risk': 'bg-gold-soft text-gold-foreground',
  Completed: 'bg-muted text-muted-foreground',
  Proposal: 'bg-card text-foreground ring-1 ring-border',
}

function ProjectsTab({ client }: { client: Client }) {
  const { projects } = getClientDetail(client)
  if (projects.length === 0) {
    return <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No projects linked to this client yet.</p>
  }
  return (
    <ul className="flex flex-col gap-3">
      {projects.map((p) => (
        <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-border p-4 transition-colors hover:border-primary/30">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold text-foreground">{p.name}</p>
            <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap', projectStatusStyle[p.status])}>{p.status}</span>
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
                className={cn('h-full rounded-full', p.status === 'At risk' ? 'bg-gold' : 'bg-primary')}
                style={{ width: `${p.progress}%` }}
              />
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">{p.progress}%</span>
          </div>
        </li>
      ))}
    </ul>
  )
}

function FollowUpsTab({ client }: { client: Client }) {
  const { followUps } = getClientDetail(client)
  return (
    <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
      {followUps.map((f) => {
        const overdue = !f.done && f.date < TODAY
        return (
          <li key={f.id} className="flex items-start gap-3 p-4">
            {f.done ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-label="Completed" />
            ) : (
              <Circle className={cn('mt-0.5 size-4 shrink-0', overdue ? 'text-destructive' : 'text-gold')} aria-label="Pending" />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="text-sm text-foreground">{f.outcome}</p>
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
  )
}

function NotesTab({ client }: { client: Client }) {
  const { notes: seed } = getClientDetail(client)
  const [notes, setNotes] = useState(seed)
  const [draft, setDraft] = useState('')

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const body = draft.trim()
          if (!body) return
          setNotes((n) => [{ id: `n-${Date.now()}`, author: 'Amara Okafor', date: TODAY, body }, ...n])
          setDraft('')
        }}
        className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3 focus-within:border-primary/40"
      >
        <label htmlFor="new-note" className="sr-only">
          Add an internal note
        </label>
        <textarea
          id="new-note"
          rows={2}
          maxLength={1000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add an internal note — only visible to your team"
          className="resize-none bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!draft.trim()}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:bg-primary/90 disabled:opacity-40"
          >
            Add note
          </button>
        </div>
      </form>
      <ul className="flex flex-col gap-3">
        {notes.map((n) => (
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
            <p className="text-sm leading-relaxed text-pretty text-foreground">{n.body || 'No notes yet.'}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

type ClientDetailsSheetProps = {
  client: Client | null
  onOpenChange: (open: boolean) => void
  onEdit: (client: Client) => void
}

export function ClientDetailsSheet({ client, onOpenChange, onEdit }: ClientDetailsSheetProps) {
  const [tab, setTab] = useState<Tab>('Overview')
  const [lastId, setLastId] = useState<string | null>(null)
  if (client && client.id !== lastId) {
    setLastId(client.id)
    setTab('Overview')
  }

  return (
    <Sheet open={client !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 border-border p-0 sm:max-w-lg">
        {client ? (
          <>
            <SheetHeader className="gap-4 border-b border-border px-6 pt-6 pb-0">
              <div className="flex items-start gap-4 pr-8">
                <ClientAvatar name={client.name} size="lg" />
                <div className="flex min-w-0 flex-col gap-1.5">
                  <SheetTitle className="text-lg font-semibold tracking-tight">{client.name}</SheetTitle>
                  <SheetDescription className="truncate text-sm text-muted-foreground">
                    {client.company} · <span className="font-mono text-xs">{client.id.toUpperCase()}</span>
                  </SheetDescription>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={client.status} />
                    <button
                      type="button"
                      onClick={() => onEdit(client)}
                      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium text-primary hover:bg-secondary"
                    >
                      <PencilLine className="size-3.5" aria-hidden="true" />
                      Edit
                    </button>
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
              {tab === 'Overview' ? <OverviewTab client={client} /> : null}
              {tab === 'Activity' ? <ActivityTab client={client} /> : null}
              {tab === 'Projects' ? <ProjectsTab client={client} /> : null}
              {tab === 'Follow-ups' ? <FollowUpsTab client={client} /> : null}
              {tab === 'Notes' ? <NotesTab key={client.id} client={client} /> : null}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
