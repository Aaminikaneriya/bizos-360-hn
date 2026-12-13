'use client'

import { Clock, FolderKanban, Mail, MapPin, PencilLine, Phone } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { memberStatuses, type MemberStatus, type TeamMember } from '@/lib/team-data'
import { cn } from '@/lib/utils'

const statusStyles: Record<MemberStatus, string> = {
  Active: 'bg-secondary text-primary',
  Remote: 'bg-muted text-foreground',
  'On Leave': 'bg-gold-soft text-gold-foreground',
}

export function MemberDetailSheet({
  member,
  onOpenChange,
  onEdit,
  onStatusChange,
}: {
  member: TeamMember | null
  onOpenChange: (open: boolean) => void
  onEdit: (member: TeamMember) => void
  onStatusChange: (id: string, status: MemberStatus) => void
}) {
  const utilization = member ? Math.round((member.allocatedHours / Math.max(1, member.capacityHours)) * 100) : 0

  return (
    <Sheet open={member !== null} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 border-border p-0 sm:max-w-lg">
        {member ? (
          <>
            <SheetHeader className="gap-4 border-b border-border px-6 pt-6 pb-5">
              <div className="flex items-start gap-4 pr-8">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-secondary text-base font-semibold text-primary ring-1 ring-primary/15">
                  {member.initials}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <SheetTitle className="text-lg font-semibold tracking-tight">{member.name}</SheetTitle>
                  <SheetDescription className="text-sm text-muted-foreground">
                    {member.role} · {member.department}
                  </SheetDescription>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', statusStyles[member.status])}>
                      {member.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEdit(member)}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-primary hover:bg-secondary"
                    >
                      <PencilLine className="size-3.5" aria-hidden="true" />
                      Edit profile
                    </button>
                  </div>
                </div>
              </div>
            </SheetHeader>

            <div className="scrollbar-thin flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <span className="text-[11px] text-muted-foreground">Utilization</span>
                  <p className="mt-1 font-mono text-base font-semibold text-foreground tabular-nums">{utilization}%</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <span className="text-[11px] text-muted-foreground">Weekly load</span>
                  <p className="mt-1 font-mono text-base font-semibold text-foreground tabular-nums">
                    {member.allocatedHours}/{member.capacityHours}h
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/40 p-3">
                  <span className="text-[11px] text-muted-foreground">Billable rate</span>
                  <p className="mt-1 font-mono text-base font-semibold text-primary tabular-nums">${member.billableRate}/h</p>
                </div>
              </div>

              <section className="flex flex-col gap-2">
                <label htmlFor="member-status-select" className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                  Update Availability
                </label>
                <Select value={member.status} onValueChange={(v) => v && onStatusChange(member.id, v as MemberStatus)}>
                  <SelectTrigger id="member-status-select" className="h-10! w-full bg-card">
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
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">Contact & Region</h3>
                <ul className="divide-y divide-border rounded-xl border border-border px-4">
                  <li className="flex items-center gap-3 py-3 text-sm">
                    <Mail className="size-4 text-muted-foreground" aria-hidden="true" />
                    <a href={`mailto:${member.email}`} className="text-primary hover:underline">
                      {member.email}
                    </a>
                  </li>
                  <li className="flex items-center gap-3 py-3 text-sm tabular-nums">
                    <Phone className="size-4 text-muted-foreground" aria-hidden="true" />
                    {member.phone}
                  </li>
                  <li className="flex items-center gap-3 py-3 text-sm">
                    <MapPin className="size-4 text-muted-foreground" aria-hidden="true" />
                    {member.location}
                  </li>
                  <li className="flex items-center gap-3 py-3 text-sm">
                    <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
                    {member.timezone} · Joined {member.joinedAt}
                  </li>
                </ul>
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
                  Assigned Projects
                </h3>
                {member.projects.length ? (
                  <ul className="flex flex-col gap-2">
                    {member.projects.map((proj) => (
                      <li key={proj} className="flex items-center gap-2.5 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm font-medium text-foreground">
                        <FolderKanban className="size-4 text-primary" aria-hidden="true" />
                        {proj}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No active projects assigned.</p>
                )}
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">Core Skills</h3>
                <div className="flex flex-wrap gap-1.5">
                  {member.skills.map((skill) => (
                    <span key={skill} className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                      {skill}
                    </span>
                  ))}
                </div>
              </section>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
