'use client'

import {
  BadgeDollarSign,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  Plus,
  Search,
  Settings2,
  Users,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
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
  formatPayrollMoney,
  type PayrollPaymentStatus,
  type PayrollPeriodType,
  type PayrollRecordItem,
  type PayrollSummaryPayload,
  type SalaryProfileItem,
} from '@/lib/payroll-data'
import { cn } from '@/lib/utils'
import { PayrollDetailSheet } from './payroll-detail-sheet'
import { PayrollRunDialog, type PayrollRunPayload } from './payroll-run-dialog'
import { SalaryProfileDialog, type SalaryProfileDraft } from './salary-profile-dialog'

type PayrollTab = 'overview' | 'runs' | 'salaries' | 'history'

const paymentBadge: Record<PayrollPaymentStatus, string> = {
  paid: 'bg-secondary text-primary',
  pending: 'bg-gold-soft text-gold-foreground',
  failed: 'bg-destructive/10 text-destructive',
}

export function PayrollWorkspace() {
  const session = useSession()
  const role = session.membership?.role || 'Employee'
  const canManage = ['Owner', 'Admin', 'Manager'].includes(role)
  const isAdmin = ['Owner', 'Admin'].includes(role)

  const [tab, setTab] = useState<PayrollTab>('overview')
  const [year, setYear] = useState<number>(() => new Date().getUTCFullYear())

  const [summaryData, setSummaryData] = useState<PayrollSummaryPayload | null>(null)
  const [salaries, setSalaries] = useState<SalaryProfileItem[]>([])
  const [records, setRecords] = useState<PayrollRecordItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [periodFilter, setPeriodFilter] = useState<'all' | PayrollPeriodType>('all')
  const [paymentFilter, setPaymentFilter] = useState<'all' | PayrollPaymentStatus>('all')
  const [historyMemberId, setHistoryMemberId] = useState<string>('all')

  const [salaryTarget, setSalaryTarget] = useState<SalaryProfileItem | null>(null)
  const [runDialogOpen, setRunDialogOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<PayrollRecordItem | null>(null)
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PayrollRecordItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const { message, notify, dismiss } = useToast()

  const fetchAll = useCallback(async (selectedYear: number) => {
    const [sumRes, salRes, recRes] = await Promise.all([
      apiFetch<PayrollSummaryPayload>(`/api/payroll/summary?year=${selectedYear}`),
      apiFetch<{ salaries: SalaryProfileItem[] }>('/api/payroll/salaries'),
      apiFetch<{ records: PayrollRecordItem[] }>('/api/payroll/records'),
    ])
    return { summary: sumRes, salaries: salRes.salaries, records: recRes.records }
  }, [])

  const reloadAll = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const next = await fetchAll(year)
      setSummaryData(next.summary)
      setSalaries(next.salaries)
      setRecords(next.records)
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load payroll data.')
    } finally {
      setLoading(false)
    }
  }, [fetchAll, year])

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let active = true
    fetchAll(year)
      .then((next) => {
        if (!active) return
        setSummaryData(next.summary)
        setSalaries(next.salaries)
        setRecords(next.records)
        setLoadError(null)
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load payroll data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, session.workspace?.id, year, fetchAll])

  const selectedRecord = records.find((r) => r.id === selectedRecordId) ?? null

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase()
    return records.filter((r) => {
      if (tab === 'history' && historyMemberId !== 'all' && r.membershipId !== historyMemberId) return false
      if (periodFilter !== 'all' && r.periodType !== periodFilter) return false
      if (paymentFilter !== 'all' && r.paymentStatus !== paymentFilter) return false
      if (!q) return true
      return `${r.payslipNumber} ${r.employeeName} ${r.employeeEmail} ${r.department} ${r.periodLabel}`
        .toLowerCase()
        .includes(q)
    })
  }, [records, tab, historyMemberId, periodFilter, paymentFilter, query])

  async function handleSaveSalary(draft: SalaryProfileDraft) {
    await apiFetch('/api/payroll/salaries', {
      method: 'POST',
      body: JSON.stringify(draft),
    })
    notify('Employee salary profile saved')
    await reloadAll()
  }

  async function handleSavePayrollRun(payload: PayrollRunPayload) {
    if (editingRecord && payload.mode === 'single') {
      await apiFetch(`/api/payroll/records/${editingRecord.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          periodLabel: payload.periodLabel,
          periodStart: payload.periodStart,
          periodEnd: payload.periodEnd,
          currency: payload.currency,
          basicSalary: payload.basicSalary,
          allowances: payload.allowances,
          bonuses: payload.bonuses,
          incentives: payload.incentives,
          deductions: payload.deductions,
          taxRatePct: payload.taxRatePct,
          paymentMethod: payload.paymentMethod,
          notes: payload.notes,
        }),
      })
      notify(`Updated ${editingRecord.payslipNumber}`)
    } else if (payload.mode === 'batch') {
      const res = await apiFetch<{ count: number }>('/api/payroll/records', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      notify(`Generated ${res.count} draft payroll slip(s)`)
    } else {
      const res = await apiFetch<{ record: PayrollRecordItem }>('/api/payroll/records', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      notify(`Created ${res.record.payslipNumber}`)
    }
    setEditingRecord(null)
    await reloadAll()
  }

  async function handleRecordAction(
    id: string,
    action: 'approve' | 'reopen' | 'mark_paid' | 'mark_failed' | 'mark_pending',
    extra?: { paymentReference?: string; failureReason?: string },
  ) {
    try {
      await apiFetch(`/api/payroll/records/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, ...extra }),
      })
      notify(
        action === 'approve'
          ? 'Payroll slip approved'
          : action === 'mark_paid'
            ? 'Marked paid & synced to Finance'
            : action === 'mark_failed'
              ? 'Marked payment failed'
              : 'Payroll slip updated',
      )
      await reloadAll()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Action failed.')
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await apiFetch(`/api/payroll/records/${deleteTarget.id}`, { method: 'DELETE' })
      if (selectedRecordId === deleteTarget.id) setSelectedRecordId(null)
      setDeleteTarget(null)
      notify('Payroll slip deleted')
      await reloadAll()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to delete payroll slip.')
    } finally {
      setDeleting(false)
    }
  }

  function handleExportCsv() {
    const params = new URLSearchParams({ format: 'csv' })
    if (periodFilter !== 'all') params.set('periodType', periodFilter)
    if (paymentFilter !== 'all') params.set('paymentStatus', paymentFilter)
    if (tab === 'history' && historyMemberId !== 'all') params.set('membershipId', historyMemberId)
    if (query.trim()) params.set('q', query.trim())
    const link = document.createElement('a')
    link.href = `/api/payroll/records?${params.toString()}`
    link.download = 'bizos-payroll-report.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    notify('Exporting payroll CSV report')
  }

  if (loading || !summaryData) {
    return (
      <div className="flex flex-col gap-6">
        <div className="h-20 w-72 animate-pulse rounded-2xl bg-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-10 text-center">
        <p className="text-sm font-medium text-destructive">{loadError}</p>
        <button
          type="button"
          onClick={() => void reloadAll()}
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          Retry
        </button>
      </div>
    )
  }

  const { summary, monthlySeries, departmentBreakdown, availableYears } = summaryData
  const yearOptions = Array.from(new Set([year, ...availableYears])).sort((a, b) => b - a)

  return (
    <>
      <section className="reveal flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Compensation &amp; Payslips</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Payroll
          </h2>
          <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
            {canManage
              ? 'Manage employee salary profiles linked to your Team directory, run monthly or weekly payroll, approve payouts and download PDF payslips.'
              : 'View your personal compensation profile, salary history and download PDF payslips.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={String(year)} onValueChange={(v) => v && setYear(Number(v))}>
            <SelectTrigger aria-label="Payroll year" className="h-10! w-28 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  FY {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-(--shadow-card) hover:border-primary/30 hover:bg-secondary/50"
          >
            <Download className="size-4" aria-hidden="true" />
            Export CSV
          </button>

          {canManage ? (
            <button
              type="button"
              onClick={() => {
                setEditingRecord(null)
                setRunDialogOpen(true)
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
            >
              <Plus className="size-4" aria-hidden="true" />
              Run payroll
            </button>
          ) : null}
        </div>
      </section>

      <section aria-label="Payroll KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Gross ({year})</span>
            <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
              <BadgeDollarSign className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {formatPayrollMoney(summary.totalGross)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatPayrollMoney(summary.totalTaxAndDeductions)} taxes &amp; deductions
          </p>
        </article>

        <article className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Paid Out ({year})</span>
            <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
              <CheckCircle2 className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-primary tabular-nums">
            {formatPayrollMoney(summary.totalPaid)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{summary.paidCount} completed payout(s)</p>
        </article>

        <article className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Pending Payouts</span>
            <span className="flex size-9 items-center justify-center rounded-xl bg-gold-soft text-gold-foreground">
              <Clock3 className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {formatPayrollMoney(summary.totalPending)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.pendingCount} pending · {summary.failedCount} failed
          </p>
        </article>

        <article className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Salary Coverage</span>
            <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-foreground">
              <Users className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {summary.configuredEmployees} / {summary.totalEmployees}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.draftCount} draft · {summary.approvedCount} approved slips
          </p>
        </article>
      </section>

      <div
        role="tablist"
        aria-label="Payroll sections"
        className="inline-flex w-fit flex-wrap rounded-xl border border-border bg-card p-1 shadow-(--shadow-card)"
      >
        {(
          [
            { id: 'overview', label: 'Overview & Reports' },
            { id: 'runs', label: `Payroll Runs (${records.length})` },
            { id: 'salaries', label: `Employee Salaries (${salaries.length})` },
            { id: 'history', label: 'Salary History' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              'rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors',
              tab === item.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Panel
            title="Monthly Payroll Summary"
            description={`Gross vs Net salary payout across FY ${year}`}
            className="xl:col-span-2"
          >
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#e8ede9" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#737d76', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#737d76', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => formatPayrollMoney(v, 'USD', true)}
                  />
                  <Tooltip
                    formatter={(val) => formatPayrollMoney(Number(val ?? 0))}
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#e8ede9', borderRadius: 12, fontSize: 12 }}
                  />
                  <Bar dataKey="gross" name="Gross Salary" fill="#c6a66b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="net" name="Net Salary" fill="#236b50" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Department Payroll" description={`Net compensation share (${year})`}>
            {departmentBreakdown.length === 0 ? (
              <div className="flex h-56 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                <Wallet className="size-8 text-muted-foreground/50" />
                <p>No payroll runs recorded for FY {year} yet.</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-3.5">
                {departmentBreakdown.map((dept) => (
                  <li key={dept.department} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground">{dept.department}</span>
                      <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                        {formatPayrollMoney(dept.net)} ({dept.share}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${dept.share}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      ) : null}

      {tab === 'salaries' ? (
        <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          {salaries.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">No employees found in this workspace.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Employee</th>
                    <th className="px-4 py-3 font-semibold">Frequency</th>
                    <th className="px-4 py-3 text-right font-semibold">Basic</th>
                    <th className="hidden px-4 py-3 text-right font-semibold md:table-cell">Allowances</th>
                    <th className="hidden px-4 py-3 text-right font-semibold lg:table-cell">Tax / Ded.</th>
                    <th className="px-4 py-3 text-right font-semibold">Est. Net</th>
                    {canManage ? <th className="px-5 py-3 text-right font-semibold">Action</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {salaries.map((s) => (
                    <tr key={s.membershipId} className="hover:bg-muted/25">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                            {s.employeeInitials}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">{s.employeeName}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {s.jobTitle} · {s.department}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {s.configured ? (
                          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold capitalize text-primary">
                            {s.payFrequency}
                          </span>
                        ) : (
                          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            Not set
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                        {formatPayrollMoney(s.basicSalary, s.currency)}
                      </td>
                      <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-muted-foreground tabular-nums md:table-cell">
                        {formatPayrollMoney(s.allowances, s.currency)}
                      </td>
                      <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-muted-foreground tabular-nums lg:table-cell">
                        {s.taxRatePct}% / {formatPayrollMoney(s.defaultDeductions, s.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-primary tabular-nums">
                        {formatPayrollMoney(s.estimatedNet, s.currency)}
                      </td>
                      {canManage ? (
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setSalaryTarget(s)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            <Settings2 className="size-3.5" />
                            {s.configured ? 'Edit' : 'Configure'}
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {tab === 'runs' || tab === 'history' ? (
        <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search payslip #, employee, department, or period…"
                className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {tab === 'history' && canManage ? (
                <Select value={historyMemberId} onValueChange={(v) => v && setHistoryMemberId(v)}>
                  <SelectTrigger aria-label="Employee filter" className="h-10! w-48 bg-card text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All employees</SelectItem>
                    {salaries.map((s) => (
                      <SelectItem key={s.membershipId} value={s.membershipId}>
                        {s.employeeName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}

              <Select value={periodFilter} onValueChange={(v) => v && setPeriodFilter(v as 'all' | PayrollPeriodType)}>
                <SelectTrigger aria-label="Period type filter" className="h-10! w-36 bg-card text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All periods</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>

              <Select value={paymentFilter} onValueChange={(v) => v && setPaymentFilter(v as 'all' | PayrollPaymentStatus)}>
                <SelectTrigger aria-label="Payment status filter" className="h-10! w-36 bg-card text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">
              {records.length === 0
                ? 'No payroll slips generated yet. Configure employee salaries and click “Run payroll”.'
                : 'No payroll records match your current filters.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Payslip</th>
                    <th className="px-4 py-3 font-semibold">Employee</th>
                    <th className="px-4 py-3 font-semibold">Period</th>
                    <th className="hidden px-4 py-3 text-right font-semibold md:table-cell">Gross</th>
                    <th className="px-4 py-3 text-right font-semibold">Net Pay</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-muted/25">
                      <td className="px-5 py-3.5">
                        <p className="font-mono text-xs font-semibold text-primary">{rec.payslipNumber}</p>
                        <p className="text-[11px] capitalize text-muted-foreground">{rec.approvalStatus}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-foreground">{rec.employeeName}</p>
                        <p className="text-xs text-muted-foreground">{rec.department}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-foreground">{rec.periodLabel}</p>
                        <p className="text-[11px] capitalize text-muted-foreground">{rec.periodType}</p>
                      </td>
                      <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-muted-foreground tabular-nums md:table-cell">
                        {formatPayrollMoney(rec.grossSalary, rec.currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatPayrollMoney(rec.netSalary, rec.currency)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize',
                            paymentBadge[rec.paymentStatus],
                          )}
                        >
                          {rec.paymentStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedRecordId(rec.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                          >
                            <Eye className="size-3.5" />
                            View
                          </button>
                          <a
                            href={`/api/payroll/records/${rec.id}/pdf`}
                            download={`${rec.payslipNumber}.pdf`}
                            aria-label={`Download ${rec.payslipNumber} PDF`}
                            className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-primary hover:bg-secondary"
                          >
                            <Download className="size-3.5" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <SalaryProfileDialog
        open={Boolean(salaryTarget)}
        onOpenChange={(open) => !open && setSalaryTarget(null)}
        employee={salaryTarget}
        onSubmit={handleSaveSalary}
      />

      <PayrollRunDialog
        open={runDialogOpen}
        onOpenChange={(open) => {
          setRunDialogOpen(open)
          if (!open) setEditingRecord(null)
        }}
        salaries={salaries}
        editing={editingRecord}
        onSubmit={handleSavePayrollRun}
      />

      <PayrollDetailSheet
        record={selectedRecord}
        canManage={canManage}
        isAdmin={isAdmin}
        onClose={() => setSelectedRecordId(null)}
        onEdit={(rec) => {
          setSelectedRecordId(null)
          setEditingRecord(rec)
          setRunDialogOpen(true)
        }}
        onAction={handleRecordAction}
        onDelete={(rec) => setDeleteTarget(rec)}
      />

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete payroll slip?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong className="text-foreground">{deleteTarget?.payslipNumber}</strong> for{' '}
              {deleteTarget?.employeeName} (and any auto-synced Finance expense entry).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex h-9 items-center rounded-lg bg-destructive px-4 text-sm font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Confirm delete'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
