'use client'

import { CalendarPlus } from 'lucide-react'
import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { primaryLeaveTypes, type AttendanceLeaveBalance, type LeaveType } from '@/lib/attendance-data'

export type LeaveMemberOption = {
  id: string
  name: string
}

export type LeaveDraft = {
  id?: string
  membershipId: string
  leaveType: LeaveType
  startDate: string
  endDate: string
  days: number
  reason: string
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

function countDays(start: string, end: string) {
  const diff = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1
  return Math.max(1, diff)
}

export function LeaveRequestDialog({
  open,
  onOpenChange,
  members,
  defaultMemberId,
  editing,
  balances = [],
  canSelectMember = true,
  submitting = false,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  members: LeaveMemberOption[]
  defaultMemberId?: string
  editing?: LeaveDraft | null
  balances?: AttendanceLeaveBalance[]
  canSelectMember?: boolean
  submitting?: boolean
  onSubmit: (draft: LeaveDraft) => Promise<void> | void
}) {
  const fallbackId = editing?.membershipId || defaultMemberId || members[0]?.id || ''
  const [membershipId, setMembershipId] = useState(fallbackId)
  const [leaveType, setLeaveType] = useState<LeaveType>(editing?.leaveType ?? 'Casual')
  const [startDate, setStartDate] = useState(
    () => editing?.startDate || new Date(Date.now() + 86_400_000).toISOString().slice(0, 10),
  )
  const [endDate, setEndDate] = useState(
    () => editing?.endDate || new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
  )
  const [reason, setReason] = useState(editing?.reason ?? '')
  const [error, setError] = useState('')

  const selectedBalance = balances.find((b) => b.type === leaveType)
  const requestedDays = startDate && endDate && endDate >= startDate ? countDays(startDate, endDate) : 0
  const exceedsBalance =
    !editing &&
    selectedBalance &&
    selectedBalance.remaining !== null &&
    requestedDays > selectedBalance.remaining &&
    (!canSelectMember || membershipId === defaultMemberId)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!startDate || !endDate || endDate < startDate) {
      setError('End date must be on or after the start date.')
      return
    }
    if (reason.trim().length < 3) {
      setError('Add a short note or handover context.')
      return
    }
    try {
      await onSubmit({
        id: editing?.id,
        membershipId,
        leaveType,
        startDate,
        endDate,
        days: requestedDays,
        reason: reason.trim(),
      })
      setReason('')
      setError('')
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit leave request.')
    }
  }

  const leaveOptions: LeaveType[] = editing && !primaryLeaveTypes.includes(editing.leaveType)
    ? [...primaryLeaveTypes, editing.leaveType]
    : [...primaryLeaveTypes, 'Annual']

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-lg">
        <DialogHeader className="flex-row items-start gap-4 border-b border-border px-6 pt-6 pb-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <CalendarPlus className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            <DialogTitle className="text-lg font-semibold tracking-tight">
              {editing ? 'Edit leave request' : 'Apply for leave'}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Balances and overlapping dates are validated automatically.
            </DialogDescription>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-6 py-5">
          {error ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="lr-member" className="text-xs font-semibold text-foreground">
                Employee
              </label>
              <Select
                value={membershipId}
                onValueChange={(v) => v && setMembershipId(v)}
                disabled={!canSelectMember || Boolean(editing)}
              >
                <SelectTrigger id="lr-member" className="h-10! w-full bg-card">
                  <SelectValue placeholder="Select employee" />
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

            <div className="flex flex-col gap-1.5">
              <label htmlFor="lr-type" className="text-xs font-semibold text-foreground">
                Leave type
              </label>
              <Select value={leaveType} onValueChange={(v) => v && setLeaveType(v as LeaveType)}>
                <SelectTrigger id="lr-type" className="h-10! w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {leaveOptions.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="lr-start" className="text-xs font-semibold text-foreground">
                Start date
              </label>
              <input id="lr-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="lr-end" className="text-xs font-semibold text-foreground">
                End date
              </label>
              <input id="lr-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
            </div>
          </div>

          {selectedBalance ? (
            <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-foreground">{selectedBalance.type} balance:</span>{' '}
              {selectedBalance.remaining === null ? (
                <span className="text-muted-foreground">Unlimited (unpaid)</span>
              ) : (
                <span className={exceedsBalance ? 'font-semibold text-destructive' : 'text-primary'}>
                  {selectedBalance.remaining} day(s) remaining of {selectedBalance.allocated}
                  {selectedBalance.pending > 0 ? ` (${selectedBalance.pending}d pending)` : ''}
                </span>
              )}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="lr-reason" className="text-xs font-semibold text-foreground">
              Reason &amp; handover note
            </label>
            <textarea
              id="lr-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                if (error) setError('')
              }}
              placeholder="Backup owner, coverage notes or reason…"
              className={`${inputClass} h-auto resize-none py-2 leading-relaxed`}
            />
          </div>

          <DialogFooter className="-mx-6 -mb-5 mt-2 rounded-b-2xl border-t border-border bg-muted/50 px-6 py-4">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90 disabled:opacity-60"
            >
              {submitting
                ? 'Saving…'
                : editing
                  ? `Save changes (${requestedDays}d)`
                  : `Submit request (${requestedDays}d)`}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
