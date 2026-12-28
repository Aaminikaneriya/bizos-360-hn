'use client'

import { Wrench } from 'lucide-react'
import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { attendanceModes, attendanceStatuses, type AttendanceMode, type AttendanceStatus } from '@/lib/attendance-data'

export type CorrectionPayload = {
  membershipId: string
  date: string
  mode: AttendanceMode
  attendanceStatus: AttendanceStatus
  checkInAt: string
  checkOutAt: string
  breakMinutes: number
  location: string
  correctionNote: string
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

export function ManualCorrectionDialog({
  open,
  onOpenChange,
  members,
  defaultDate,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  members: { id: string; name: string }[]
  defaultDate: string
  onSubmit: (payload: CorrectionPayload) => Promise<void>
}) {
  const [membershipId, setMembershipId] = useState(members[0]?.id || '')
  const [date, setDate] = useState(defaultDate)
  const [mode, setMode] = useState<AttendanceMode>('In Office')
  const [status, setStatus] = useState<AttendanceStatus>('Present')
  const [checkInAt, setCheckInAt] = useState('09:00')
  const [checkOutAt, setCheckOutAt] = useState('17:30')
  const [breakMinutes, setBreakMinutes] = useState('30')
  const [correctionNote, setCorrectionNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!membershipId) {
      setError('Select an employee.')
      return
    }
    if (correctionNote.trim().length < 4) {
      setError('Provide a reason for this manual correction (recorded in audit logs).')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await onSubmit({
        membershipId,
        date,
        mode,
        attendanceStatus: status,
        checkInAt,
        checkOutAt,
        breakMinutes: Number(breakMinutes) || 0,
        location: '',
        correctionNote: correctionNote.trim(),
      })
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save manual correction.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-border sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            <Wrench className="size-4 text-primary" aria-hidden="true" />
            Manual Attendance Correction
          </DialogTitle>
          <DialogDescription>
            Creates or updates a daily shift record and logs the change to the HR audit trail.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          {error ? (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              <span>Employee</span>
              <Select value={membershipId} onValueChange={(v) => v && setMembershipId(v)}>
                <SelectTrigger className="h-10 rounded-lg border-border bg-card">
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
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} required />
            </label>
            <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              <span>Mode</span>
              <Select value={mode} onValueChange={(v) => v && setMode(v as AttendanceMode)}>
                <SelectTrigger className="h-10 rounded-lg border-border bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {attendanceModes.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              <span>Status</span>
              <Select value={status} onValueChange={(v) => v && setStatus(v as AttendanceStatus)}>
                <SelectTrigger className="h-10 rounded-lg border-border bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {attendanceStatuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Check-in (HH:mm)
              <input type="time" value={checkInAt} onChange={(e) => setCheckInAt(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Check-out (HH:mm)
              <input type="time" value={checkOutAt} onChange={(e) => setCheckOutAt(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground sm:col-span-2">
              Break Time (minutes)
              <input type="number" min={0} max={480} value={breakMinutes} onChange={(e) => setBreakMinutes(e.target.value)} className={inputClass} />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Audit Reason / Correction Note *
            <textarea
              rows={2}
              value={correctionNote}
              onChange={(e) => setCorrectionNote(e.target.value)}
              placeholder="e.g. Forgot to clock out after client workshop"
              className="w-full rounded-lg border border-border bg-card p-3 text-sm text-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none"
              required
            />
          </label>

          <DialogFooter className="gap-2 pt-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {submitting ? 'Saving…' : 'Apply Correction'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
