'use client'

import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { departments, memberStatuses, type Department, type MemberStatus } from '@/lib/team-data'

export type ApiTeamMember = {
  id: string
  userId?: string
  name: string
  email: string
  initials: string
  workspaceRole: 'Owner' | 'Admin' | 'Manager' | 'Employee'
  role: string
  department: string
  phone: string
  location: string
  timezone: string
  status: MemberStatus | 'Invited'
  capacityHours: number
  allocatedHours: number
  billableRate: number
  skills: string[]
  joinedAt: string
}

export type TeamMemberDraft = {
  name: string
  email: string
  role: 'Admin' | 'Manager' | 'Employee'
  jobTitle: string
  department: Department | string
  phone: string
  location: string
  timezone: string
  status: MemberStatus | 'Invited'
  capacityHours: number
  allocatedHours: number
  billableRate: number
  skills: string[]
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

function MemberForm({
  editing,
  onSubmit,
  onCancel,
}: {
  editing: ApiTeamMember | null
  onSubmit: (draft: TeamMemberDraft) => Promise<void>
  onCancel: () => void
}) {
  const [name, setName] = useState(editing?.name ?? '')
  const [email, setEmail] = useState(editing?.email ?? '')
  const [workspaceRole, setWorkspaceRole] = useState<'Admin' | 'Manager' | 'Employee'>(
    editing && editing.workspaceRole !== 'Owner' ? editing.workspaceRole : 'Employee',
  )
  const [jobTitle, setJobTitle] = useState(editing?.role ?? '')
  const [department, setDepartment] = useState<string>(editing?.department ?? 'Engineering')
  const [phone, setPhone] = useState(editing?.phone === '—' ? '' : (editing?.phone ?? ''))
  const [location, setLocation] = useState(editing?.location ?? 'London, UK')
  const [timezone, setTimezone] = useState(editing?.timezone ?? 'GMT+0')
  const [status, setStatus] = useState<MemberStatus | 'Invited'>(editing?.status ?? 'Active')
  const [capacityHours, setCapacityHours] = useState(editing?.capacityHours ?? 40)
  const [allocatedHours, setAllocatedHours] = useState(editing?.allocatedHours ?? 24)
  const [billableRate, setBillableRate] = useState(editing?.billableRate ?? 175)
  const [skillsText, setSkillsText] = useState(editing?.skills.join(', ') ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) {
      setError('Enter the team member’s full name.')
      return
    }
    if (!jobTitle.trim()) {
      setError('Enter a job title or role.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid work email address.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: workspaceRole,
        jobTitle: jobTitle.trim(),
        department,
        phone: phone.trim(),
        location: location.trim() || 'Remote',
        timezone: timezone.trim() || 'UTC',
        status,
        capacityHours: Math.max(8, Math.min(80, Number(capacityHours) || 40)),
        allocatedHours: Math.max(0, Math.min(80, Number(allocatedHours) || 0)),
        billableRate: Math.max(0, Number(billableRate) || 0),
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save member')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="scrollbar-thin grid flex-1 grid-cols-1 gap-4 overflow-y-auto px-6 py-5 sm:grid-cols-2">
        {error ? (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive sm:col-span-2">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-name" className="text-xs font-semibold text-foreground">
            Full name
          </label>
          <input id="tm-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Nadia Chen" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-email" className="text-xs font-semibold text-foreground">
            Work email
          </label>
          <input
            id="tm-email"
            type="email"
            disabled={Boolean(editing)}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@okaforlane.com"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-job" className="text-xs font-semibold text-foreground">
            Job title
          </label>
          <input id="tm-job" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Product Designer" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-wrole" className="text-xs font-semibold text-foreground">
            Workspace role
          </label>
          <Select value={workspaceRole} onValueChange={(v) => v && setWorkspaceRole(v as typeof workspaceRole)}>
            <SelectTrigger id="tm-wrole" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Admin">Admin</SelectItem>
              <SelectItem value="Manager">Manager</SelectItem>
              <SelectItem value="Employee">Employee</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-dept" className="text-xs font-semibold text-foreground">
            Department
          </label>
          <Select value={department} onValueChange={(v) => v && setDepartment(v)}>
            <SelectTrigger id="tm-dept" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {departments.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-status" className="text-xs font-semibold text-foreground">
            Availability status
          </label>
          <Select value={status} onValueChange={(v) => v && setStatus(v as MemberStatus)}>
            <SelectTrigger id="tm-status" className="h-10! w-full bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {memberStatuses.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-phone" className="text-xs font-semibold text-foreground">
            Phone
          </label>
          <input id="tm-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+44 20 7946 0199" className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-loc" className="text-xs font-semibold text-foreground">
            Location
          </label>
          <input id="tm-loc" value={location} onChange={(e) => setLocation(e.target.value)} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tm-tz" className="text-xs font-semibold text-foreground">
            Timezone
          </label>
          <input id="tm-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tm-cap" className="text-xs font-semibold text-foreground">
              Cap (h)
            </label>
            <input id="tm-cap" type="number" min={1} max={80} value={capacityHours} onChange={(e) => setCapacityHours(Number(e.target.value) || 40)} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tm-alloc" className="text-xs font-semibold text-foreground">
              Alloc (h)
            </label>
            <input id="tm-alloc" type="number" min={0} max={80} value={allocatedHours} onChange={(e) => setAllocatedHours(Number(e.target.value) || 0)} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="tm-rate" className="text-xs font-semibold text-foreground">
              $/hr
            </label>
            <input id="tm-rate" type="number" min={0} step={5} value={billableRate} onChange={(e) => setBillableRate(Number(e.target.value) || 0)} className={inputClass} />
          </div>
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="tm-skills" className="text-xs font-semibold text-foreground">
            Skills (comma-separated)
          </label>
          <input id="tm-skills" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Design Systems, TypeScript" className={inputClass} />
        </div>
      </div>

      <DialogFooter className="m-0 rounded-b-2xl border-t border-border bg-muted/50 px-6 py-4">
        <button type="button" onClick={onCancel} className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90 disabled:opacity-60">
          {saving ? 'Saving…' : editing ? 'Save profile' : 'Invite member'}
        </button>
      </DialogFooter>
    </form>
  )
}

export function MemberFormDialog({
  open,
  onOpenChange,
  editing,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: ApiTeamMember | null
  onSubmit: (draft: TeamMemberDraft) => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(92dvh,760px)] flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-xl">
        <DialogHeader className="flex-row items-start gap-4 border-b border-border px-6 pt-6 pb-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <UserPlus className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            <DialogTitle className="text-lg font-semibold tracking-tight">
              {editing ? `Edit ${editing.name}` : 'Invite team member'}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Configure workspace role, department, weekly capacity and billing rate.
            </DialogDescription>
          </div>
        </DialogHeader>
        {open ? (
          <MemberForm
            key={editing?.id ?? 'new'}
            editing={editing}
            onCancel={() => onOpenChange(false)}
            onSubmit={async (draft) => {
              await onSubmit(draft)
              onOpenChange(false)
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
