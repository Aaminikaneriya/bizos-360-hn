'use client'

import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  EMPLOYMENT_TYPES,
  HR_DEPARTMENTS,
  HR_STATUSES,
  WORK_MODES,
  type EmploymentType,
  type HrDirectoryItem,
  type HrEmployeeStatus,
  type WorkMode,
} from '@/lib/hr-data'

export type RegisterEmployeePayload = {
  name: string
  email: string
  workspaceRole: 'Admin' | 'Manager' | 'Employee'
  hrAccess: boolean
  designation: string
  department: string
  employmentType: EmploymentType
  workMode: WorkMode
  status: HrEmployeeStatus
  joiningDate: string
  reportingManagerId: string
  phone: string
  location: string
  seedOnboarding: boolean
  basicSalary?: number
  allowances?: number
  taxRatePct?: number
  payFrequency: 'monthly' | 'weekly'
  salaryCurrency: 'USD' | 'EUR' | 'GBP'
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

export function EmployeeRegisterDialog({
  open,
  managers,
  isOwner,
  onOpenChange,
  onSubmit,
}: {
  open: boolean
  managers: HrDirectoryItem[]
  isOwner: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: RegisterEmployeePayload) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [designation, setDesignation] = useState('')
  const [department, setDepartment] = useState<string>('Engineering')
  const [workspaceRole, setWorkspaceRole] = useState<'Admin' | 'Manager' | 'Employee'>('Employee')
  const [hrAccess, setHrAccess] = useState(false)
  const [employmentType, setEmploymentType] = useState<EmploymentType>('Full-time')
  const [workMode, setWorkMode] = useState<WorkMode>('Hybrid')
  const [status, setStatus] = useState<HrEmployeeStatus>('Active')
  const [joiningDate, setJoiningDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [reportingManagerId, setReportingManagerId] = useState('none')
  const [phone, setPhone] = useState('')
  const [location, setLocation] = useState('Remote')
  const [seedOnboarding, setSeedOnboarding] = useState(true)

  const [basicSalary, setBasicSalary] = useState('')
  const [allowances, setAllowances] = useState('')
  const [taxRatePct, setTaxRatePct] = useState('0')
  const [payFrequency, setPayFrequency] = useState<'monthly' | 'weekly'>('monthly')
  const [salaryCurrency, setSalaryCurrency] = useState<'USD' | 'EUR' | 'GBP'>('USD')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function resetForm() {
    setName('')
    setEmail('')
    setDesignation('')
    setDepartment('Engineering')
    setWorkspaceRole('Employee')
    setHrAccess(false)
    setEmploymentType('Full-time')
    setWorkMode('Hybrid')
    setStatus('Active')
    setJoiningDate(new Date().toISOString().slice(0, 10))
    setReportingManagerId('none')
    setPhone('')
    setLocation('Remote')
    setSeedOnboarding(true)
    setBasicSalary('')
    setAllowances('')
    setTaxRatePct('0')
    setError(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (name.trim().length < 2) {
      setError('Full name is required.')
      return
    }
    if (!email.trim().includes('@')) {
      setError('A valid work email address is required.')
      return
    }
    if (designation.trim().length < 2) {
      setError('Designation / job title is required.')
      return
    }

    setSubmitting(true)
    try {
      const parsedBasic = basicSalary.trim() ? Number(basicSalary) : undefined
      await onSubmit({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        workspaceRole,
        hrAccess: isOwner ? hrAccess : false,
        designation: designation.trim(),
        department,
        employmentType,
        workMode,
        status,
        joiningDate,
        reportingManagerId: reportingManagerId === 'none' ? '' : reportingManagerId,
        phone: phone.trim(),
        location: location.trim() || 'Remote',
        seedOnboarding,
        basicSalary: parsedBasic && Number.isFinite(parsedBasic) && parsedBasic > 0 ? parsedBasic : undefined,
        allowances: Number(allowances) || 0,
        taxRatePct: Math.min(60, Math.max(0, Number(taxRatePct) || 0)),
        payFrequency,
        salaryCurrency,
      })
      resetForm()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register employee.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null)
        onOpenChange(next)
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-border sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            <UserPlus className="size-5 text-primary" aria-hidden="true" />
            Register Employee
          </DialogTitle>
          <DialogDescription>
            Creates a unified Team &amp; HR record with an auto-generated Employee ID (EMP-XXXX) and optional Payroll compensation.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5 pt-2">
          {error ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              Full Name *
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Elena Rostova"
                className={inputClass}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              Work Email *
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="elena@company.com"
                className={inputClass}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              Designation / Title *
              <input
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Product Designer"
                className={inputClass}
                required
              />
            </label>
            <div className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              <span>Department</span>
              <Select value={department} onValueChange={(v) => v && setDepartment(v)}>
                <SelectTrigger className="h-10 w-full rounded-lg border-border bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HR_DEPARTMENTS.map((dept) => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              <span>Employment Type</span>
              <Select value={employmentType} onValueChange={(v) => v && setEmploymentType(v as EmploymentType)}>
                <SelectTrigger className="h-10 w-full rounded-lg border-border bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              <span>Work Mode</span>
              <Select value={workMode} onValueChange={(v) => v && setWorkMode(v as WorkMode)}>
                <SelectTrigger className="h-10 w-full rounded-lg border-border bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WORK_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              Joining Date
              <input
                type="date"
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className={inputClass}
              />
            </label>
            <div className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              <span>Status</span>
              <Select value={status} onValueChange={(v) => v && setStatus(v as HrEmployeeStatus)}>
                <SelectTrigger className="h-10 w-full rounded-lg border-border bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HR_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              <span>Workspace Role</span>
              <Select
                value={workspaceRole}
                onValueChange={(v) => v && setWorkspaceRole(v as 'Admin' | 'Manager' | 'Employee')}
              >
                <SelectTrigger className="h-10 w-full rounded-lg border-border bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Employee">Employee (Self-Service)</SelectItem>
                  <SelectItem value="Manager">Manager (Team Lead)</SelectItem>
                  <SelectItem value="Admin">Admin / HR Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              <span>Reporting Manager</span>
              <Select value={reportingManagerId} onValueChange={(v) => v && setReportingManagerId(v)}>
                <SelectTrigger className="h-10 w-full rounded-lg border-border bg-card">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No direct manager</SelectItem>
                  {managers.map((m) => (
                    <SelectItem key={m.membershipId} value={m.membershipId}>
                      {m.name} ({m.department})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              Phone
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 415 555 0100"
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              Location
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="London, UK / Remote"
                className={inputClass}
              />
            </label>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-xs font-semibold text-foreground">Optional Payroll Compensation Setup</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Leave blank to configure later in the employee profile or Payroll module.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Basic Salary
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(e.target.value)}
                  placeholder="5000"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Allowances
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={allowances}
                  onChange={(e) => setAllowances(e.target.value)}
                  placeholder="500"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Tax Rate %
                <input
                  type="number"
                  min={0}
                  max={60}
                  step="0.5"
                  value={taxRatePct}
                  onChange={(e) => setTaxRatePct(e.target.value)}
                  className={inputClass}
                />
              </label>
              <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                <span>Currency</span>
                <Select value={salaryCurrency} onValueChange={(v) => v && setSalaryCurrency(v as 'USD' | 'EUR' | 'GBP')}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-border bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground sm:col-span-2">
                <span>Pay Frequency</span>
                <Select value={payFrequency} onValueChange={(v) => v && setPayFrequency(v as 'monthly' | 'weekly')}>
                  <SelectTrigger className="h-10 w-full rounded-lg border-border bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 text-sm">
            <label className="flex cursor-pointer items-center gap-2.5 text-foreground">
              <input
                type="checkbox"
                checked={seedOnboarding}
                onChange={(e) => setSeedOnboarding(e.target.checked)}
                className="size-4 accent-primary"
              />
              <span>Auto-create default 6-step onboarding checklist</span>
            </label>
            {isOwner ? (
              <label className="flex cursor-pointer items-center gap-2.5 text-foreground">
                <input
                  type="checkbox"
                  checked={hrAccess}
                  onChange={(e) => setHrAccess(e.target.checked)}
                  className="size-4 accent-primary"
                />
                <span>Grant HR Admin privileges (can manage employees, checklists &amp; payroll salaries)</span>
              </label>
            ) : null}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {submitting ? 'Registering…' : 'Register Employee'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
