'use client'

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CircleDollarSign,
  Download,
  Pencil,
  PieChart,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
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
  ALL_FINANCE_CATEGORIES,
  formatFinanceMoney,
  type FinanceBudget,
  type FinanceSummaryPayload,
  type FinanceTransaction,
  type TransactionStatus,
  type TransactionType,
} from '@/lib/finance-data'
import { cn } from '@/lib/utils'
import { BudgetFormDialog, type BudgetDraft } from './budget-form-dialog'
import { TransactionFormDialog, type TransactionDraft } from './transaction-form-dialog'

type FinanceTab = 'overview' | 'expenses' | 'income' | 'budgets'

const statusBadge: Record<TransactionStatus, string> = {
  completed: 'bg-secondary text-primary',
  pending: 'bg-gold-soft text-gold-foreground',
  cancelled: 'bg-muted text-muted-foreground',
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatBudgetPeriod(b: FinanceBudget) {
  if (b.period === 'yearly') return `FY ${b.year}`
  if (b.period === 'quarterly') return `Q${b.quarter ?? 1} ${b.year}`
  return `${MONTH_SHORT[(b.month ?? 1) - 1] ?? 'Jan'} ${b.year}`
}

export function FinanceWorkspace() {
  const session = useSession()
  const canManage = Boolean(session.membership && ['Owner', 'Admin', 'Manager'].includes(session.membership.role))
  const canDelete = Boolean(session.membership && ['Owner', 'Admin'].includes(session.membership.role))

  const [tab, setTab] = useState<FinanceTab>('overview')
  const [year, setYear] = useState<number>(() => new Date().getUTCFullYear())
  const [chartView, setChartView] = useState<'monthly' | 'yearly'>('monthly')

  const [summaryData, setSummaryData] = useState<FinanceSummaryPayload | null>(null)
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([])
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'amount_desc' | 'amount_asc'>('newest')

  const [txDialogOpen, setTxDialogOpen] = useState(false)
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense')
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null)

  const [budgetDialogOpen, setBudgetDialogOpen] = useState(false)
  const [editingBudget, setEditingBudget] = useState<FinanceBudget | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<
    { kind: 'transaction'; item: FinanceTransaction } | { kind: 'budget'; item: FinanceBudget } | null
  >(null)
  const [deleting, setDeleting] = useState(false)

  const { message, notify, dismiss } = useToast()

  const fetchAll = useCallback(async (selectedYear: number) => {
    const [sumRes, txRes, projRes] = await Promise.all([
      apiFetch<FinanceSummaryPayload>(`/api/finance/summary?year=${selectedYear}`),
      apiFetch<{ transactions: FinanceTransaction[] }>('/api/finance/transactions'),
      apiFetch<{ projects: { id: string; name: string }[] }>('/api/projects'),
    ])
    return {
      summary: sumRes,
      transactions: txRes.transactions,
      projects: projRes.projects.map((p) => ({ id: p.id, name: p.name })),
    }
  }, [])

  const reloadAll = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const next = await fetchAll(year)
      setSummaryData(next.summary)
      setTransactions(next.transactions)
      setProjects(next.projects)
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load financial data.')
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
        setTransactions(next.transactions)
        setProjects(next.projects)
        setLoadError(null)
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load financial data.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, session.workspace?.id, year, fetchAll])

  const filteredTransactions = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = transactions.filter((tx) => {
      if (tab === 'expenses' && tx.type !== 'expense') return false
      if (tab === 'income' && tx.type !== 'income') return false
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false
      if (fromDate && tx.date < fromDate) return false
      if (toDate && tx.date > toDate) return false
      if (!q) return true
      return `${tx.title} ${tx.category} ${tx.vendorOrClient} ${tx.reference} ${tx.projectName} ${tx.notes}`
        .toLowerCase()
        .includes(q)
    })

    const sorted = [...rows]
    if (sort === 'oldest') sorted.sort((a, b) => a.date.localeCompare(b.date))
    else if (sort === 'amount_desc') sorted.sort((a, b) => b.amount - a.amount)
    else if (sort === 'amount_asc') sorted.sort((a, b) => a.amount - b.amount)
    else sorted.sort((a, b) => b.date.localeCompare(a.date))
    return sorted
  }, [transactions, tab, categoryFilter, statusFilter, fromDate, toDate, query, sort])

  async function handleSaveTransaction(draft: TransactionDraft) {
    if (editingTx) {
      await apiFetch(`/api/finance/transactions/${editingTx.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...draft,
          projectId: draft.projectId || null,
        }),
      })
      notify('Transaction updated')
    } else {
      await apiFetch('/api/finance/transactions', {
        method: 'POST',
        body: JSON.stringify({
          ...draft,
          projectId: draft.projectId || undefined,
        }),
      })
      notify(draft.type === 'expense' ? 'Expense recorded' : 'Income recorded')
    }
    setEditingTx(null)
    await reloadAll()
  }

  async function handleSaveBudget(draft: BudgetDraft) {
    if (editingBudget) {
      await apiFetch(`/api/finance/budgets/${editingBudget.id}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      })
      notify('Budget updated')
    } else {
      await apiFetch('/api/finance/budgets', {
        method: 'POST',
        body: JSON.stringify(draft),
      })
      notify('Budget created')
    }
    setEditingBudget(null)
    await reloadAll()
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      if (deleteTarget.kind === 'transaction') {
        await apiFetch(`/api/finance/transactions/${deleteTarget.item.id}`, { method: 'DELETE' })
        notify('Transaction deleted')
      } else {
        await apiFetch(`/api/finance/budgets/${deleteTarget.item.id}`, { method: 'DELETE' })
        notify('Budget deleted')
      }
      setDeleteTarget(null)
      await reloadAll()
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to delete record.')
    } finally {
      setDeleting(false)
    }
  }

  function handleExportCsv() {
    const params = new URLSearchParams({ format: 'csv' })
    if (tab === 'expenses') params.set('type', 'expense')
    if (tab === 'income') params.set('type', 'income')
    if (categoryFilter !== 'all') params.set('category', categoryFilter)
    if (statusFilter !== 'all') params.set('status', statusFilter)
    if (fromDate) params.set('from', fromDate)
    if (toDate) params.set('to', toDate)
    if (query.trim()) params.set('q', query.trim())
    const link = document.createElement('a')
    link.href = `/api/finance/transactions?${params.toString()}`
    link.download = 'bizos-finance-ledger.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    notify('Exporting finance ledger CSV')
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

  const { summary, monthlySeries, yearlySeries, categoryBreakdown, budgets, availableYears } = summaryData
  const chartRows =
    chartView === 'monthly'
      ? monthlySeries.map((m) => ({ month: m.month, revenue: m.revenue, expenses: m.expenses, net: m.net }))
      : yearlySeries.map((y) => ({ month: String(y.year), revenue: y.revenue, expenses: y.expenses, net: y.net }))
  const yearOptions = Array.from(new Set([year, ...availableYears])).sort((a, b) => b - a)

  return (
    <>
      <section className="reveal flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Treasury &amp; Ledger</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Finance
          </h2>
          <p className="max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
            Track real operating expenses, income transactions, category budgets and monthly/yearly profit directly from MongoDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={String(year)} onValueChange={(v) => v && setYear(Number(v))}>
            <SelectTrigger aria-label="Fiscal year" className="h-10! w-28 bg-card">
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
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingBudget(null)
                  setBudgetDialogOpen(true)
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-(--shadow-card) hover:border-primary/30 hover:bg-secondary/50"
              >
                <PieChart className="size-4 text-primary" aria-hidden="true" />
                New budget
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null)
                  setTxDefaultType(tab === 'income' ? 'income' : 'expense')
                  setTxDialogOpen(true)
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
              >
                <Plus className="size-4" aria-hidden="true" />
                Record transaction
              </button>
            </>
          ) : null}
        </div>
      </section>

      <section aria-label="Finance KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Revenue ({year})</span>
            <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {formatFinanceMoney(summary.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatFinanceMoney(summary.invoiceRevenue)} paid invoices · {formatFinanceMoney(summary.manualIncome)} logged income
          </p>
        </article>

        <article className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total Expenses ({year})</span>
            <span className="flex size-9 items-center justify-center rounded-xl bg-gold-soft text-gold-foreground">
              <ArrowDownRight className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {formatFinanceMoney(summary.totalExpenses)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatFinanceMoney(summary.pendingExpenses)} pending expenses
          </p>
        </article>

        <article className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Net Profit ({year})</span>
            <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
              <TrendingUp className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p
            className={cn(
              'mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums',
              summary.netProfit < 0 ? 'text-destructive' : 'text-primary',
            )}
          >
            {formatFinanceMoney(summary.netProfit)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.totalRevenue > 0 ? `${summary.profitMargin}% net margin` : 'No completed revenue yet'}
          </p>
        </article>

        <article className="reveal rounded-2xl border border-border bg-card p-5 shadow-(--shadow-card)">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Pending Cashflow</span>
            <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-foreground">
              <Wallet className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {formatFinanceMoney(summary.pendingIncome - summary.pendingExpenses)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            +{formatFinanceMoney(summary.pendingIncome)} in · −{formatFinanceMoney(summary.pendingExpenses)} out
          </p>
        </article>
      </section>

      <div role="tablist" aria-label="Finance sections" className="inline-flex w-fit flex-wrap rounded-xl border border-border bg-card p-1 shadow-(--shadow-card)">
        {(
          [
            { id: 'overview', label: 'Overview & Ledger' },
            { id: 'expenses', label: 'Expenses' },
            { id: 'income', label: 'Income' },
            { id: 'budgets', label: `Budgets (${budgets.length})` },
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
            title="Revenue vs Expenses"
            description={chartView === 'monthly' ? `Monthly cashflow for FY ${year}` : 'Multi-year financial performance'}
            className="xl:col-span-2"
            action={
              <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
                {(['monthly', 'yearly'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setChartView(mode)}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition-colors',
                      chartView === mode ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            }
          >
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {chartView === 'monthly' ? (
                  <AreaChart data={chartRows} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="finRev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#236b50" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#236b50" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e8ede9" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: '#737d76', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: '#737d76', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => formatFinanceMoney(v, 'USD', true)}
                    />
                    <Tooltip
                      formatter={(val) => formatFinanceMoney(Number(val ?? 0))}
                      contentStyle={{ backgroundColor: '#fff', borderColor: '#e8ede9', borderRadius: 12, fontSize: 12 }}
                    />
                    <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#236b50" strokeWidth={2.25} fill="url(#finRev)" />
                    <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#c6a66b" strokeWidth={2} fill="none" />
                  </AreaChart>
                ) : (
                  <BarChart data={chartRows} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="#e8ede9" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: '#737d76', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: '#737d76', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => formatFinanceMoney(v, 'USD', true)}
                    />
                    <Tooltip
                      formatter={(val) => formatFinanceMoney(Number(val ?? 0))}
                      contentStyle={{ backgroundColor: '#fff', borderColor: '#e8ede9', borderRadius: 12, fontSize: 12 }}
                    />
                    <Bar dataKey="revenue" name="Revenue" fill="#236b50" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#c6a66b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Expense Breakdown" description={`Completed spend by category (${year})`}>
            {categoryBreakdown.length === 0 ? (
              <div className="flex h-56 flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                <CircleDollarSign className="size-8 text-muted-foreground/50" />
                <p>No completed expenses recorded for FY {year} yet.</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-3.5">
                {categoryBreakdown.slice(0, 7).map((cat) => (
                  <li key={cat.category} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground">{cat.category}</span>
                      <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                        {formatFinanceMoney(cat.amount)} ({cat.share}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${cat.share}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      ) : null}

      {tab === 'budgets' ? (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {budgets.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card p-12 text-center">
              <PieChart className="size-9 text-muted-foreground/60" />
              <div>
                <p className="text-sm font-semibold text-foreground">No budgets configured yet</p>
                <p className="mt-1 text-xs text-muted-foreground">Create category budgets to monitor monthly, quarterly, or yearly spend.</p>
              </div>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBudget(null)
                    setBudgetDialogOpen(true)
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
                >
                  <Plus className="size-3.5" />
                  Create first budget
                </button>
              ) : null}
            </div>
          ) : (
            budgets.map((b) => (
              <article
                key={b.id}
                className={cn(
                  'reveal flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-(--shadow-card)',
                  b.overBudget ? 'border-destructive/40' : 'border-border',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{b.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {b.category} · {formatBudgetPeriod(b)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {canManage ? (
                      <button
                        type="button"
                        aria-label={`Edit ${b.name}`}
                        onClick={() => {
                          setEditingBudget(b)
                          setBudgetDialogOpen(true)
                        }}
                        className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        aria-label={`Delete ${b.name}`}
                        onClick={() => setDeleteTarget({ kind: 'budget', item: b })}
                        className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xl font-semibold text-foreground tabular-nums">
                    {formatFinanceMoney(b.spent, b.currency)}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    of {formatFinanceMoney(b.amountLimit, b.currency)}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        b.overBudget ? 'bg-destructive' : b.utilizationPct >= 80 ? 'bg-gold' : 'bg-primary',
                      )}
                      style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={cn('font-medium', b.overBudget ? 'text-destructive' : 'text-muted-foreground')}>
                      {b.overBudget ? (
                        <span className="inline-flex items-center gap-1">
                          <AlertTriangle className="size-3" />
                          Over by {formatFinanceMoney(Math.abs(b.remaining), b.currency)}
                        </span>
                      ) : (
                        `${formatFinanceMoney(b.remaining, b.currency)} remaining`
                      )}
                    </span>
                    <span className="font-mono font-semibold text-foreground tabular-nums">{b.utilizationPct}%</span>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      ) : (
        <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, category, vendor, client, or reference…"
                className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select value={categoryFilter} onValueChange={(v) => v && setCategoryFilter(v)}>
                <SelectTrigger aria-label="Category filter" className="h-10! w-44 bg-card text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {ALL_FINANCE_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={(v) => v && setStatusFilter(v as 'all' | TransactionStatus)}>
                <SelectTrigger aria-label="Status filter" className="h-10! w-36 bg-card text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>

              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-10 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
              />
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-10 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
              />

              <Select value={sort} onValueChange={(v) => v && setSort(v as typeof sort)}>
                <SelectTrigger aria-label="Sort transactions" className="h-10! w-36 bg-card text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="oldest">Oldest first</SelectItem>
                  <SelectItem value="amount_desc">Highest amount</SelectItem>
                  <SelectItem value="amount_asc">Lowest amount</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">
              {transactions.length === 0
                ? 'No transactions recorded yet. Add an expense or income entry to start tracking real cashflow.'
                : 'No transactions match your current filters.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Transaction</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="hidden px-4 py-3 font-semibold md:table-cell">Method</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                    {canManage ? <th className="px-5 py-3 text-right font-semibold">Actions</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-muted/25">
                      <td className="px-5 py-3.5 font-mono text-xs whitespace-nowrap text-muted-foreground">{tx.date}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-foreground">{tx.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {[tx.vendorOrClient, tx.projectName, tx.reference].filter(Boolean).join(' · ') || 'General ledger'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs whitespace-nowrap text-foreground">{tx.category}</td>
                      <td className="hidden px-4 py-3.5 text-xs whitespace-nowrap text-muted-foreground md:table-cell">
                        {tx.paymentMethod}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize', statusBadge[tx.status])}>
                          {tx.status}
                        </span>
                      </td>
                      <td
                        className={cn(
                          'px-4 py-3.5 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums',
                          tx.type === 'income' ? 'text-primary' : 'text-foreground',
                        )}
                      >
                        {tx.type === 'income' ? '+' : '−'}
                        {formatFinanceMoney(tx.amount, tx.currency)}
                      </td>
                      {canManage ? (
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${tx.title}`}
                              onClick={() => {
                                setEditingTx(tx)
                                setTxDefaultType(tx.type)
                                setTxDialogOpen(true)
                              }}
                              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            {canDelete ? (
                              <button
                                type="button"
                                aria-label={`Delete ${tx.title}`}
                                onClick={() => setDeleteTarget({ kind: 'transaction', item: tx })}
                                className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            ) : null}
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
      )}

      <TransactionFormDialog
        open={txDialogOpen}
        onOpenChange={(open) => {
          setTxDialogOpen(open)
          if (!open) setEditingTx(null)
        }}
        defaultType={txDefaultType}
        editing={editingTx}
        projects={projects}
        onSubmit={handleSaveTransaction}
      />

      <BudgetFormDialog
        open={budgetDialogOpen}
        onOpenChange={(open) => {
          setBudgetDialogOpen(open)
          if (!open) setEditingBudget(null)
        }}
        defaultYear={year}
        editing={editingBudget}
        onSubmit={handleSaveBudget}
      />

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Delete {deleteTarget?.kind === 'budget' ? 'budget' : 'transaction'}?
            </DialogTitle>
            <DialogDescription>
              This will permanently remove{' '}
              <strong className="text-foreground">
                {deleteTarget?.kind === 'budget' ? deleteTarget.item.name : deleteTarget?.item.title}
              </strong>{' '}
              from your workspace MongoDB records.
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
