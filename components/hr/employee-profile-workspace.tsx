'use client'

import {
  ArrowLeft,
  BadgeDollarSign,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  User,
  UserX,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Panel } from '@/components/dashboard/panel'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { useSession } from '@/lib/client/session'
import {
  EMPLOYMENT_TYPES,
  HR_DEPARTMENTS,
  HR_DOCUMENT_CATEGORIES,
  HR_GENDERS,
  HR_STATUSES,
  WORK_MODES,
  type EmployeeDetailPayload,
  type EmploymentType,
  type HrDocumentCategory,
  type HrEmployeeStatus,
  type HrGender,
  type WorkMode,
} from '@/lib/hr-data'
import { formatPayrollMoney } from '@/lib/payroll-data'
import { cn } from '@/lib/utils'

type ProfileTab = 'profile' | 'compensation' | 'leave' | 'documents' | 'checklists' | 'performance'

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none disabled:opacity-60'

const statusStyles: Record<string, string> = {
  Active: 'bg-secondary text-primary',
  Remote: 'bg-muted text-foreground',
  'On Leave': 'bg-gold-soft text-gold-foreground',
  Invited: 'bg-gold-soft/70 text-gold-foreground',
  Inactive: 'bg-muted text-muted-foreground',
  Resigned: 'bg-destructive/10 text-destructive',
}

export function EmployeeProfileWorkspace({ membershipId }: { membershipId: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const session = useSession()
  const initialTab = (searchParams.get('tab') as ProfileTab | null) || 'profile'

  const [tab, setTab] = useState<ProfileTab>(
    ['profile', 'compensation', 'leave', 'documents', 'checklists', 'performance'].includes(initialTab)
      ? initialTab
      : 'profile',
  )
  const [data, setData] = useState<EmployeeDetailPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Editable Profile fields
  const [name, setName] = useState('')
  const [employeeCode, setEmployeeCode] = useState('')
  const [designation, setDesignation] = useState('')
  const [department, setDepartment] = useState('Operations')
  const [employmentType, setEmploymentType] = useState<EmploymentType>('Full-time')
  const [workMode, setWorkMode] = useState<WorkMode>('Hybrid')
  const [status, setStatus] = useState<HrEmployeeStatus>('Active')
  const [joiningDate, setJoiningDate] = useState('')
  const [resignationDate, setResignationDate] = useState('')
  const [probationEndDate, setProbationEndDate] = useState('')
  const [phone, setPhone] = useState('')
  const [location, setLocation] = useState('')
  const [personalEmail, setPersonalEmail] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState<HrGender>('')
  const [nationality, setNationality] = useState('')
  const [address, setAddress] = useState('')
  const [ecName, setEcName] = useState('')
  const [ecPhone, setEcPhone] = useState('')
  const [ecRelation, setEcRelation] = useState('')
  const [annualLeave, setAnnualLeave] = useState(20)
  const [sickLeave, setSickLeave] = useState(10)
  const [personalLeave, setPersonalLeave] = useState(5)
  const [parentalLeave, setParentalLeave] = useState(15)
  const [hrNotes, setHrNotes] = useState('')
  const [hrAccess, setHrAccess] = useState(false)

  // Salary quick-edit dialog
  const [salaryOpen, setSalaryOpen] = useState(false)
  const [salBasic, setSalBasic] = useState('0')
  const [salAllow, setSalAllow] = useState('0')
  const [salDed, setSalDed] = useState('0')
  const [salTax, setSalTax] = useState('0')
  const [salFreq, setSalFreq] = useState<'monthly' | 'weekly'>('monthly')
  const [salCurr, setSalCurr] = useState<'USD' | 'EUR' | 'GBP'>('USD')

  // Document upload state
  const [docTitle, setDocTitle] = useState('')
  const [docCategory, setDocCategory] = useState<HrDocumentCategory>('Contract')
  const [docExpiry, setDocExpiry] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [uploadingDoc, setUploadingDoc] = useState(false)

  // Checklist state
  const [newOnboardItem, setNewOnboardItem] = useState('')
  const [newOffboardItem, setNewOffboardItem] = useState('')

  // Performance review dialog
  const [reviewOpen, setReviewOpen] = useState(false)
  const [revPeriod, setRevPeriod] = useState('Q4 2026')
  const [revRating, setRevRating] = useState('4')
  const [revGoals, setRevGoals] = useState('')
  const [revStrengths, setRevStrengths] = useState('')
  const [revImprovements, setRevImprovements] = useState('')

  // Resign / Offboard modal
  const [resignOpen, setResignOpen] = useState(false)

  const { message, notify, dismiss } = useToast()

  const hydrate = useCallback((payload: EmployeeDetailPayload) => {
    const e = payload.employee
    setName(e.name)
    setEmployeeCode(e.employeeCode)
    setDesignation(e.designation)
    setDepartment(e.department)
    setEmploymentType(e.employmentType)
    setWorkMode(e.workMode)
    setStatus(e.status)
    setJoiningDate(e.joiningDate)
    setResignationDate(e.resignationDate)
    setProbationEndDate(e.probationEndDate)
    setPhone(e.phone)
    setLocation(e.location)
    setPersonalEmail(e.personalEmail)
    setDateOfBirth(e.dateOfBirth)
    setGender(e.gender)
    setNationality(e.nationality)
    setAddress(e.address)
    setEcName(e.emergencyContactName)
    setEcPhone(e.emergencyContactPhone)
    setEcRelation(e.emergencyContactRelation)
    setAnnualLeave(e.leaveAllowance.annual)
    setSickLeave(e.leaveAllowance.sick)
    setPersonalLeave(e.leaveAllowance.personal)
    setParentalLeave(e.leaveAllowance.parental)
    setHrNotes(e.hrNotes)
    setHrAccess(e.hrAccess)

    const p = payload.compensation.profile
    if (p) {
      setSalBasic(String(p.basicSalary))
      setSalAllow(String(p.allowances))
      setSalDed(String(p.defaultDeductions))
      setSalTax(String(p.taxRatePct))
      setSalFreq(p.payFrequency)
      setSalCurr(p.currency)
    }
  }, [])

  const reload = useCallback(async () => {
    try {
      const res = await apiFetch<EmployeeDetailPayload>(`/api/hr/employees/${membershipId}`)
      setData(res)
      hydrate(res)
      setError(null)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load employee profile.')
    } finally {
      setLoading(false)
    }
  }, [membershipId, hydrate])

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let active = true
    apiFetch<EmployeeDetailPayload>(`/api/hr/employees/${membershipId}`)
      .then((res) => {
        if (!active) return
        setData(res)
        hydrate(res)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof ApiClientError ? err.message : 'Unable to load employee profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, membershipId, hydrate])

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!data) return
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        phone,
        location,
        personalEmail,
        dateOfBirth,
        gender,
        nationality,
        address,
        emergencyContactName: ecName,
        emergencyContactPhone: ecPhone,
        emergencyContactRelation: ecRelation,
      }
      if (data.permissions.canManageHr) {
        body.name = name
        body.employeeCode = employeeCode
        body.designation = designation
        body.department = department
        body.employmentType = employmentType
        body.workMode = workMode
        body.status = status
        body.joiningDate = joiningDate
        body.resignationDate = resignationDate
        body.probationEndDate = probationEndDate
        body.leaveAllowance = {
          annual: Number(annualLeave) || 0,
          sick: Number(sickLeave) || 0,
          personal: Number(personalLeave) || 0,
          parental: Number(parentalLeave) || 0,
        }
        body.hrNotes = hrNotes
        if (data.permissions.tier === 'ceo') {
          body.hrAccess = hrAccess
        }
      }
      await apiFetch(`/api/hr/employees/${membershipId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })
      notify('Employee profile saved.')
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Failed to save profile.')
    } finally {
      setSaving(false)
    }
  }

  async function saveSalary() {
    try {
      await apiFetch('/api/payroll/salaries', {
        method: 'POST',
        body: JSON.stringify({
          membershipId,
          payFrequency: salFreq,
          currency: salCurr,
          basicSalary: Number(salBasic) || 0,
          allowances: Number(salAllow) || 0,
          defaultDeductions: Number(salDed) || 0,
          taxRatePct: Number(salTax) || 0,
        }),
      })
      notify('Compensation synced with Payroll.')
      setSalaryOpen(false)
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to save compensation.')
    }
  }

  async function handleDocumentUpload(e: React.FormEvent) {
    e.preventDefault()
    if (!docFile || !docTitle.trim()) {
      notify('Provide a document title and choose a file (PDF, PNG, JPG, WEBP).')
      return
    }
    setUploadingDoc(true)
    try {
      const formData = new FormData()
      formData.append('file', docFile)
      const uploadRes = await fetch('/api/uploads', { method: 'POST', body: formData })
      const uploadJson = await uploadRes.json()
      if (!uploadRes.ok || !uploadJson.ok) {
        throw new Error(uploadJson.error || 'File upload failed.')
      }

      await apiFetch(`/api/hr/employees/${membershipId}/documents`, {
        method: 'POST',
        body: JSON.stringify({
          title: docTitle.trim(),
          category: docCategory,
          filename: uploadJson.data.filename,
          expiryDate: docExpiry,
        }),
      })
      setDocTitle('')
      setDocExpiry('')
      setDocFile(null)
      notify('Document attached to employee profile.')
      await reload()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to attach document.')
    } finally {
      setUploadingDoc(false)
    }
  }

  async function deleteDocument(docId: string) {
    try {
      await apiFetch(`/api/hr/employees/${membershipId}/documents?docId=${encodeURIComponent(docId)}`, {
        method: 'DELETE',
      })
      notify('Document removed.')
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to remove document.')
    }
  }

  async function checklistAction(payload: Record<string, unknown>) {
    try {
      await apiFetch(`/api/hr/employees/${membershipId}/checklists`, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update checklist.')
    }
  }

  async function addReview(e: React.FormEvent) {
    e.preventDefault()
    try {
      await apiFetch(`/api/hr/employees/${membershipId}/performance`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'add',
          period: revPeriod.trim(),
          rating: Number(revRating) || 4,
          goals: revGoals.trim(),
          strengths: revStrengths.trim(),
          improvements: revImprovements.trim(),
          status: 'Submitted',
        }),
      })
      setRevGoals('')
      setRevStrengths('')
      setRevImprovements('')
      setReviewOpen(false)
      notify('Performance review added.')
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Failed to add review.')
    }
  }

  async function reviewAction(action: 'acknowledge' | 'remove', reviewId: string) {
    try {
      await apiFetch(`/api/hr/employees/${membershipId}/performance`, {
        method: 'POST',
        body: JSON.stringify({ action, reviewId }),
      })
      notify(action === 'acknowledge' ? 'Review acknowledged.' : 'Review removed.')
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Failed to update review.')
    }
  }

  async function handleResign() {
    try {
      await apiFetch(`/api/hr/employees/${membershipId}?mode=resign`, { method: 'DELETE' })
      notify('Employee marked as Resigned.')
      setResignOpen(false)
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to mark employee resigned.')
    }
  }

  async function handleLeaveDecision(id: string, nextStatus: 'approved' | 'declined') {
    try {
      await apiFetch(`/api/attendance/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      notify(`Leave request ${nextStatus}.`)
      await reload()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update leave status.')
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">
        <p className="font-semibold">{error || 'Employee not found.'}</p>
        <button
          type="button"
          onClick={() => router.push('/hr')}
          className="mt-4 rounded-lg border border-border bg-card px-4 py-2 text-xs font-medium text-foreground"
        >
          Back to HR Directory
        </button>
      </div>
    )
  }

  const emp = data.employee
  const perms = data.permissions
  const canEditPersonal = perms.canManageHr || data.isSelf

  return (
    <div className="flex flex-col gap-6">
      <ToastBanner message={message} onDismiss={dismiss} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/hr"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to HR Directory
        </Link>
        {perms.canDelete && emp.workspaceRole !== 'Owner' && emp.status !== 'Resigned' ? (
          <button
            type="button"
            onClick={() => setResignOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 text-xs font-semibold text-destructive hover:bg-destructive/15"
          >
            <UserX className="size-3.5" aria-hidden="true" />
            Mark Resigned
          </button>
        ) : null}
      </div>

      {/* Header Card */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-secondary text-xl font-bold text-primary">
            {emp.initials}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-foreground sm:text-2xl">{emp.name}</h1>
              <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-muted-foreground">
                {emp.employeeCode}
              </span>
              <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', statusStyles[emp.status])}>
                {emp.status}
              </span>
              {emp.hrAccess ? (
                <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-semibold text-gold-foreground">
                  HR Admin
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {emp.designation} · {emp.department} · {emp.employmentType} ({emp.workMode})
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {emp.email} {emp.joiningDate ? `· Joined ${emp.joiningDate}` : ''}
              {emp.reportingManagerName ? ` · Reports to ${emp.reportingManagerName}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/payroll"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <BadgeDollarSign className="size-3.5 text-primary" aria-hidden="true" />
            Payroll
          </Link>
          <Link
            href="/attendance"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <CalendarClock className="size-3.5 text-primary" aria-hidden="true" />
            Attendance
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { id: 'profile', label: 'Profile', icon: User },
            { id: 'compensation', label: 'Compensation', icon: BadgeDollarSign },
            { id: 'leave', label: 'Leave & Attendance', icon: CalendarClock },
            { id: 'documents', label: `Documents (${emp.documents.length})`, icon: FileText },
            { id: 'checklists', label: 'Onboarding & Offboarding', icon: ClipboardCheck },
            { id: 'performance', label: `Performance (${emp.performanceReviews.length})`, icon: Star },
          ] as const
        ).map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm',
                tab === item.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </div>

      {/* Profile Tab */}
      {tab === 'profile' ? (
        <form onSubmit={saveProfile} className="flex flex-col gap-5">
          <Panel title="Professional Details" description="Synced directly with Team, Attendance, and Payroll.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Full Name
                <input disabled={!perms.canManageHr} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Employee ID
                <input
                  disabled={!perms.canManageHr}
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
                  className={cn(inputClass, 'font-mono')}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Designation
                <input
                  disabled={!perms.canManageHr}
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className={inputClass}
                />
              </label>
              <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                <span>Department</span>
                <Select disabled={!perms.canManageHr} value={department} onValueChange={(v) => v && setDepartment(v)}>
                  <SelectTrigger className="h-10 rounded-lg border-border bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HR_DEPARTMENTS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                <span>Employment Type</span>
                <Select
                  disabled={!perms.canManageHr}
                  value={employmentType}
                  onValueChange={(v) => v && setEmploymentType(v as EmploymentType)}
                >
                  <SelectTrigger className="h-10 rounded-lg border-border bg-background">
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
              <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                <span>Work Mode</span>
                <Select disabled={!perms.canManageHr} value={workMode} onValueChange={(v) => v && setWorkMode(v as WorkMode)}>
                  <SelectTrigger className="h-10 rounded-lg border-border bg-background">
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
              <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                <span>Status</span>
                <Select disabled={!perms.canManageHr} value={status} onValueChange={(v) => v && setStatus(v as HrEmployeeStatus)}>
                  <SelectTrigger className="h-10 rounded-lg border-border bg-background">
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
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Joining Date
                <input
                  type="date"
                  disabled={!perms.canManageHr}
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Probation End Date
                <input
                  type="date"
                  disabled={!perms.canManageHr}
                  value={probationEndDate}
                  onChange={(e) => setProbationEndDate(e.target.value)}
                  className={inputClass}
                />
              </label>
              {status === 'Resigned' || resignationDate ? (
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Resignation Date
                  <input
                    type="date"
                    disabled={!perms.canManageHr}
                    value={resignationDate}
                    onChange={(e) => setResignationDate(e.target.value)}
                    className={inputClass}
                  />
                </label>
              ) : null}
            </div>

            {perms.tier === 'ceo' && emp.workspaceRole !== 'Owner' ? (
              <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={hrAccess}
                  onChange={(e) => setHrAccess(e.target.checked)}
                  className="size-4 accent-primary"
                />
                <span>Grant HR Admin privileges to this employee</span>
              </label>
            ) : null}
          </Panel>

          <Panel title="Personal Details & Emergency Contact" description="Employees may keep their own personal details updated.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Phone
                <input disabled={!canEditPersonal} value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Personal Email
                <input
                  type="email"
                  disabled={!canEditPersonal}
                  value={personalEmail}
                  onChange={(e) => setPersonalEmail(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Location
                <input
                  disabled={!canEditPersonal}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Date of Birth
                <input
                  type="date"
                  disabled={!canEditPersonal}
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className={inputClass}
                />
              </label>
              <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                <span>Gender</span>
                <Select disabled={!canEditPersonal} value={gender || 'unset'} onValueChange={(v) => setGender(v === 'unset' ? '' : (v as HrGender))}>
                  <SelectTrigger className="h-10 rounded-lg border-border bg-background">
                    <SelectValue placeholder="Prefer not to say" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unset">Not specified</SelectItem>
                    {HR_GENDERS.filter(Boolean).map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Nationality
                <input
                  disabled={!canEditPersonal}
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground sm:col-span-2 lg:col-span-3">
                Address
                <input
                  disabled={!canEditPersonal}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Emergency Contact Name
                <input disabled={!canEditPersonal} value={ecName} onChange={(e) => setEcName(e.target.value)} className={inputClass} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Emergency Contact Phone
                <input disabled={!canEditPersonal} value={ecPhone} onChange={(e) => setEcPhone(e.target.value)} className={inputClass} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Relationship
                <input
                  disabled={!canEditPersonal}
                  value={ecRelation}
                  onChange={(e) => setEcRelation(e.target.value)}
                  placeholder="Spouse / Parent / Sibling"
                  className={inputClass}
                />
              </label>
            </div>
          </Panel>

          {perms.canManageHr ? (
            <Panel title="Annual Leave Allowance & HR Notes" description="Controls leave balance calculations for this employee.">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Annual (days)
                  <input type="number" min={0} value={annualLeave} onChange={(e) => setAnnualLeave(Number(e.target.value))} className={inputClass} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Sick (days)
                  <input type="number" min={0} value={sickLeave} onChange={(e) => setSickLeave(Number(e.target.value))} className={inputClass} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Personal (days)
                  <input type="number" min={0} value={personalLeave} onChange={(e) => setPersonalLeave(Number(e.target.value))} className={inputClass} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Parental (days)
                  <input type="number" min={0} value={parentalLeave} onChange={(e) => setParentalLeave(Number(e.target.value))} className={inputClass} />
                </label>
              </div>
              <label className="mt-4 flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Internal HR Notes (never visible to regular employees)
                <textarea
                  rows={3}
                  value={hrNotes}
                  onChange={(e) => setHrNotes(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none"
                />
              </label>
            </Panel>
          ) : null}

          {canEditPersonal ? (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                <Save className="size-4" aria-hidden="true" />
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          ) : null}
        </form>
      ) : null}

      {/* Compensation Tab (Payroll Integrated) */}
      {tab === 'compensation' ? (
        !data.compensation.visible ? (
          <Panel title="Compensation Restricted">
            <p className="text-sm text-muted-foreground">
              Salary and payslip details are restricted to CEO/Owner, HR/Admin, and the employee themselves.
            </p>
          </Panel>
        ) : (
          <div className="flex flex-col gap-5">
            <Panel
              title="Salary Structure (Synced with Payroll)"
              description="Changes here immediately update Payroll salary profiles."
              action={
                perms.canManageComp ? (
                  <button
                    type="button"
                    onClick={() => setSalaryOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    Edit Salary
                  </button>
                ) : null
              }
            >
              {data.compensation.profile ? (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-xl bg-background p-4">
                    <p className="text-xs text-muted-foreground">Basic Salary</p>
                    <p className="mt-1 font-mono text-lg font-bold text-foreground">
                      {formatPayrollMoney(data.compensation.profile.basicSalary, data.compensation.profile.currency)}
                    </p>
                    <p className="text-[11px] text-muted-foreground capitalize">{data.compensation.profile.payFrequency}</p>
                  </div>
                  <div className="rounded-xl bg-background p-4">
                    <p className="text-xs text-muted-foreground">Allowances</p>
                    <p className="mt-1 font-mono text-lg font-bold text-foreground">
                      {formatPayrollMoney(data.compensation.profile.allowances, data.compensation.profile.currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-background p-4">
                    <p className="text-xs text-muted-foreground">Tax &amp; Deductions</p>
                    <p className="mt-1 font-mono text-lg font-bold text-foreground">
                      {data.compensation.profile.taxRatePct}%
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      + {formatPayrollMoney(data.compensation.profile.defaultDeductions, data.compensation.profile.currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary/70 p-4">
                    <p className="text-xs font-medium text-primary">Estimated Net</p>
                    <p className="mt-1 font-mono text-lg font-bold text-primary">
                      {formatPayrollMoney(data.compensation.profile.estimatedNet, data.compensation.profile.currency)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="py-4 text-sm text-muted-foreground">
                  No salary profile configured yet. {perms.canManageComp ? 'Click Edit Salary to configure.' : ''}
                </p>
              )}
            </Panel>

            <Panel title="Recent Payslips" description="Generated directly from Payroll runs.">
              {data.compensation.recentPayslips.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">No payslips issued yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                        <th className="py-2.5">Payslip #</th>
                        <th className="py-2.5">Period</th>
                        <th className="py-2.5">Gross</th>
                        <th className="py-2.5">Net</th>
                        <th className="py-2.5">Status</th>
                        <th className="py-2.5 text-right">PDF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.compensation.recentPayslips.map((slip) => (
                        <tr key={slip.id}>
                          <td className="py-2.5 font-mono text-xs">{slip.payslipNumber}</td>
                          <td className="py-2.5 text-xs">{slip.periodLabel}</td>
                          <td className="py-2.5 font-mono text-xs">
                            {formatPayrollMoney(slip.grossSalary, slip.currency as 'USD' | 'EUR' | 'GBP')}
                          </td>
                          <td className="py-2.5 font-mono text-xs font-semibold text-primary">
                            {formatPayrollMoney(slip.netSalary, slip.currency as 'USD' | 'EUR' | 'GBP')}
                          </td>
                          <td className="py-2.5 text-xs capitalize">{slip.paymentStatus}</td>
                          <td className="py-2.5 text-right">
                            <a
                              href={`/api/payroll/records/${slip.id}/pdf`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                            >
                              <Download className="size-3.5" aria-hidden="true" />
                              PDF
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        )
      ) : null}

      {/* Leave & Attendance Tab */}
      {tab === 'leave' ? (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.leaveBalances.map((bal) => {
              const usedPct = bal.allocated > 0 ? Math.min(100, Math.round((bal.used / bal.allocated) * 100)) : 0
              return (
                <div key={bal.type} className="rounded-2xl border border-border bg-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">{bal.type} Leave</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {bal.used}/{bal.allocated}d used
                    </span>
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-primary">{bal.remaining}d</p>
                  <p className="text-[11px] text-muted-foreground">
                    Remaining {bal.pending > 0 ? `· ${bal.pending}d pending` : ''}
                  </p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${usedPct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>

          <Panel title="Leave History" description="All leave requests from Attendance & Leave.">
            {data.leaveHistory.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">No leave requests recorded.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {data.leaveHistory.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {l.type} · {l.startDate} → {l.endDate} ({l.days}d)
                      </p>
                      <p className="text-xs text-muted-foreground">{l.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize',
                          l.status === 'approved'
                            ? 'bg-secondary text-primary'
                            : l.status === 'declined'
                              ? 'bg-destructive/10 text-destructive'
                              : 'bg-gold-soft text-gold-foreground',
                        )}
                      >
                        {l.status}
                      </span>
                      {l.status === 'pending' && perms.canApproveLeave ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l.id, 'approved')}
                            className="rounded-lg bg-primary p-1.5 text-primary-foreground hover:bg-primary/90"
                            aria-label="Approve leave"
                          >
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l.id, 'declined')}
                            className="rounded-lg border border-border bg-card p-1.5 text-destructive hover:bg-destructive/10"
                            aria-label="Decline leave"
                          >
                            <XCircle className="size-4" aria-hidden="true" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title={`Attendance Summary (${data.attendanceSummary.monthPrefix})`}
            description={`${data.attendanceSummary.daysLogged} shift(s) logged · ${data.attendanceSummary.totalHours} hours total`}
          >
            {data.attendanceSummary.recentShifts.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">No check-in shifts recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2">Date</th>
                      <th className="py-2">Mode</th>
                      <th className="py-2">Check-in</th>
                      <th className="py-2">Check-out</th>
                      <th className="py-2 text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.attendanceSummary.recentShifts.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 font-mono">{s.date}</td>
                        <td className="py-2">{s.mode}</td>
                        <td className="py-2 font-mono">{s.checkInAt || '—'}</td>
                        <td className="py-2 font-mono">{s.checkOutAt || '—'}</td>
                        <td className="py-2 text-right font-mono">
                          {s.workingMinutes ? `${(s.workingMinutes / 60).toFixed(1)}h` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      ) : null}

      {/* Documents Tab */}
      {tab === 'documents' ? (
        <div className="flex flex-col gap-5">
          {canEditPersonal ? (
            <Panel title="Attach Employee Document" description="Stored securely in MongoDB (PDF, PNG, JPG, WEBP up to 2 MB).">
              <form onSubmit={handleDocumentUpload} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Document title (e.g. Offer Letter)"
                  className={cn(inputClass, 'lg:col-span-2')}
                  required
                />
                <Select value={docCategory} onValueChange={(v) => v && setDocCategory(v as HrDocumentCategory)}>
                  <SelectTrigger className="h-10 rounded-lg border-border bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HR_DOCUMENT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                  className="h-10 rounded-lg border border-border bg-background px-2 py-2 text-xs text-foreground"
                  required
                />
                <button
                  type="submit"
                  disabled={uploadingDoc}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  <Upload className="size-3.5" aria-hidden="true" />
                  {uploadingDoc ? 'Uploading…' : 'Upload & Attach'}
                </button>
              </form>
            </Panel>
          ) : null}

          <Panel title="Employee Documents" description="Contracts, offer letters, ID proofs, and certificates.">
            {emp.documents.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No documents attached yet.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {emp.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                        <FileText className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{doc.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {doc.category} · {Math.max(1, Math.round(doc.size / 1024))} KB · Uploaded {doc.uploadedAt} by{' '}
                          {doc.uploadedByName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Download className="size-3.5" aria-hidden="true" />
                        Open
                      </a>
                      {perms.canManageHr ? (
                        <button
                          type="button"
                          onClick={() => deleteDocument(doc.id)}
                          className="inline-flex h-8 items-center rounded-lg border border-border bg-card p-1.5 text-destructive hover:bg-destructive/10"
                          aria-label="Delete document"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      ) : null}

      {/* Onboarding & Offboarding Checklists Tab */}
      {tab === 'checklists' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Panel
            title="Onboarding Checklist"
            action={
              perms.canManageHr ? (
                <button
                  type="button"
                  onClick={() => checklistAction({ action: 'apply_template', kind: 'onboarding' })}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
                >
                  Apply Default
                </button>
              ) : null
            }
          >
            {perms.canManageHr ? (
              <div className="mb-3 flex gap-2">
                <input
                  value={newOnboardItem}
                  onChange={(e) => setNewOnboardItem(e.target.value)}
                  placeholder="Add onboarding step…"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newOnboardItem.trim()) return
                    checklistAction({ action: 'add', kind: 'onboarding', title: newOnboardItem.trim() })
                    setNewOnboardItem('')
                  }}
                  className="h-10 shrink-0 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
                >
                  Add
                </button>
              </div>
            ) : null}
            <div className="flex flex-col gap-2">
              {emp.onboardingChecklist.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">No onboarding items yet.</p>
              ) : (
                emp.onboardingChecklist.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2 rounded-xl border border-border bg-background p-3">
                    <label className="flex flex-1 cursor-pointer items-start gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={!perms.canManageHr && !data.isSelf}
                        onChange={(e) =>
                          checklistAction({
                            action: 'toggle',
                            kind: 'onboarding',
                            itemId: item.id,
                            completed: e.target.checked,
                          })
                        }
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <div>
                        <p className={cn('text-xs font-medium', item.completed ? 'text-muted-foreground line-through' : 'text-foreground')}>
                          {item.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.category}
                          {item.completedAt ? ` · Done ${item.completedAt}` : ''}
                        </p>
                      </div>
                    </label>
                    {perms.canManageHr ? (
                      <button
                        type="button"
                        onClick={() => checklistAction({ action: 'remove', kind: 'onboarding', itemId: item.id })}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="Remove item"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </Panel>

          <Panel
            title="Offboarding Checklist"
            action={
              perms.canManageHr ? (
                <button
                  type="button"
                  onClick={() => checklistAction({ action: 'apply_template', kind: 'offboarding' })}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
                >
                  Apply Default
                </button>
              ) : null
            }
          >
            {perms.canManageHr ? (
              <div className="mb-3 flex gap-2">
                <input
                  value={newOffboardItem}
                  onChange={(e) => setNewOffboardItem(e.target.value)}
                  placeholder="Add offboarding step…"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newOffboardItem.trim()) return
                    checklistAction({ action: 'add', kind: 'offboarding', title: newOffboardItem.trim() })
                    setNewOffboardItem('')
                  }}
                  className="h-10 shrink-0 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
                >
                  Add
                </button>
              </div>
            ) : null}
            <div className="flex flex-col gap-2">
              {emp.offboardingChecklist.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">No offboarding items yet.</p>
              ) : (
                emp.offboardingChecklist.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2 rounded-xl border border-border bg-background p-3">
                    <label className="flex flex-1 cursor-pointer items-start gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={!perms.canManageHr}
                        onChange={(e) =>
                          checklistAction({
                            action: 'toggle',
                            kind: 'offboarding',
                            itemId: item.id,
                            completed: e.target.checked,
                          })
                        }
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <div>
                        <p className={cn('text-xs font-medium', item.completed ? 'text-muted-foreground line-through' : 'text-foreground')}>
                          {item.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.category}
                          {item.completedAt ? ` · Done ${item.completedAt}` : ''}
                        </p>
                      </div>
                    </label>
                    {perms.canManageHr ? (
                      <button
                        type="button"
                        onClick={() => checklistAction({ action: 'remove', kind: 'offboarding', itemId: item.id })}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="Remove item"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      ) : null}

      {/* Performance Tab */}
      {tab === 'performance' ? (
        <Panel
          title="Performance Reviews"
          description="Structured review history, ratings, goals, and acknowledgments."
          action={
            perms.canReviewPerformance && (!data.isSelf || perms.tier === 'ceo') ? (
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add Review
              </button>
            ) : null
          }
        >
          {emp.performanceReviews.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No performance reviews recorded yet.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {emp.performanceReviews.map((rev) => (
                <div key={rev.id} className="rounded-xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{rev.period}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-gold-foreground">
                        <Star className="size-3 fill-current" aria-hidden="true" />
                        {rev.rating} / 5
                      </span>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-primary">
                        {rev.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        By {rev.reviewerName} · {rev.reviewDate}
                      </span>
                      {data.isSelf && rev.status !== 'Acknowledged' ? (
                        <button
                          type="button"
                          onClick={() => reviewAction('acknowledge', rev.id)}
                          className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground"
                        >
                          Acknowledge
                        </button>
                      ) : null}
                      {perms.canManageHr ? (
                        <button
                          type="button"
                          onClick={() => reviewAction('remove', rev.id)}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label="Delete review"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                    <div>
                      <p className="font-semibold text-muted-foreground">Goals</p>
                      <p className="mt-0.5 text-foreground">{rev.goals || '—'}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-muted-foreground">Strengths</p>
                      <p className="mt-0.5 text-foreground">{rev.strengths || '—'}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-muted-foreground">Areas for Growth</p>
                      <p className="mt-0.5 text-foreground">{rev.improvements || '—'}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      ) : null}

      {/* Salary Dialog */}
      <Dialog open={salaryOpen} onOpenChange={setSalaryOpen}>
        <DialogContent className="border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Salary Profile</DialogTitle>
            <DialogDescription>Updates Payroll salary profile for {emp.name}.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Basic Salary
              <input type="number" min={0} value={salBasic} onChange={(e) => setSalBasic(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Allowances
              <input type="number" min={0} value={salAllow} onChange={(e) => setSalAllow(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Default Deductions
              <input type="number" min={0} value={salDed} onChange={(e) => setSalDed(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Tax Rate %
              <input type="number" min={0} max={60} value={salTax} onChange={(e) => setSalTax(e.target.value)} className={inputClass} />
            </label>
            <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              <span>Currency</span>
              <Select value={salCurr} onValueChange={(v) => v && setSalCurr(v as 'USD' | 'EUR' | 'GBP')}>
                <SelectTrigger className="h-10 rounded-lg border-border bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="GBP">GBP</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              <span>Frequency</span>
              <Select value={salFreq} onValueChange={(v) => v && setSalFreq(v as 'monthly' | 'weekly')}>
                <SelectTrigger className="h-10 rounded-lg border-border bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2 pt-3">
            <button
              type="button"
              onClick={() => setSalaryOpen(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveSalary}
              className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Save to Payroll
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Performance Review Dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="border-border sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Performance Review</DialogTitle>
            <DialogDescription>Record evaluation for {emp.name}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={addReview} className="flex flex-col gap-3 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Period
                <input value={revPeriod} onChange={(e) => setRevPeriod(e.target.value)} className={inputClass} required />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Rating (1 – 5)
                <input
                  type="number"
                  min={1}
                  max={5}
                  step="0.5"
                  value={revRating}
                  onChange={(e) => setRevRating(e.target.value)}
                  className={inputClass}
                  required
                />
              </label>
            </div>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Goals
              <textarea
                rows={2}
                value={revGoals}
                onChange={(e) => setRevGoals(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2.5 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Strengths
              <textarea
                rows={2}
                value={revStrengths}
                onChange={(e) => setRevStrengths(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2.5 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Areas for Improvement
              <textarea
                rows={2}
                value={revImprovements}
                onChange={(e) => setRevImprovements(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2.5 text-sm"
              />
            </label>
            <DialogFooter className="gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="h-9 rounded-lg border border-border px-4 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
              >
                Submit Review
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mark Resigned Modal */}
      <Dialog open={resignOpen} onOpenChange={setResignOpen}>
        <DialogContent className="border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mark Employee as Resigned?</DialogTitle>
            <DialogDescription>
              This preserves all attendance, leave, documents, and payroll history for {emp.name} while setting their status to Resigned.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <button
              type="button"
              onClick={() => setResignOpen(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleResign}
              className="h-9 rounded-lg bg-destructive px-4 text-xs font-semibold text-white"
            >
              Confirm Resignation
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
