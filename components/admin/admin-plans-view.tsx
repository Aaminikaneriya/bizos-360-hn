'use client'

import { Check, Layers, Pencil, Plus, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminShell } from '@/components/admin/admin-shell'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  ALL_PLATFORM_MODULES,
  type AdminPlan,
  type AdminSubscription,
  type ModuleKey,
  type SubscriptionStatus,
} from '@/lib/admin-data'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const subStatusBadge: Record<SubscriptionStatus, string> = {
  active: 'bg-secondary text-primary',
  trialing: 'bg-gold-soft text-gold-foreground',
  expired: 'bg-muted text-muted-foreground',
  cancelled: 'bg-destructive/10 text-destructive',
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

function emptyModules(): Record<ModuleKey, boolean> {
  return {
    crm: true,
    projects: true,
    tasks: true,
    team: true,
    invoices: false,
    attendance: false,
    reports: false,
    announcements: true,
  }
}

export function AdminPlansView() {
  const [plans, setPlans] = useState<AdminPlan[]>([])
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<'plans' | 'subscriptions'>('plans')
  const [subFilter, setSubFilter] = useState<'all' | SubscriptionStatus>('all')
  const [subQuery, setSubQuery] = useState('')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [tagline, setTagline] = useState('')
  const [monthlyPriceUsd, setMonthlyPriceUsd] = useState('49')
  const [yearlyPriceUsd, setYearlyPriceUsd] = useState('490')
  const [maxSeats, setMaxSeats] = useState('15')
  const [storageGb, setStorageGb] = useState('50')
  const [featuresText, setFeaturesText] = useState('')
  const [modules, setModules] = useState<Record<ModuleKey, boolean>>(emptyModules())
  const [formError, setFormError] = useState('')
  const { message, notify, dismiss } = useToast()

  useEffect(() => {
    let active = true
    apiFetch<{ plans: AdminPlan[]; subscriptions: AdminSubscription[] }>('/api/admin/plans')
      .then((res) => {
        if (!active) return
        setPlans(res.plans)
        setSubscriptions(res.subscriptions)
      })
      .catch((err) => {
        if (active) notify(err instanceof ApiClientError ? err.message : 'Unable to load plans.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [notify])

  const filteredSubs = useMemo(() => {
    const q = subQuery.trim().toLowerCase()
    return subscriptions.filter((s) => {
      if (subFilter !== 'all' && s.status !== subFilter) return false
      if (!q) return true
      return `${s.workspaceName} ${s.ownerEmail} ${s.planName}`.toLowerCase().includes(q)
    })
  }, [subscriptions, subFilter, subQuery])

  function openCreatePlan() {
    setEditingPlanId(null)
    setName('')
    setTagline('')
    setMonthlyPriceUsd('49')
    setYearlyPriceUsd('490')
    setMaxSeats('15')
    setStorageGb('50')
    setFeaturesText('Priority email support\nCustom workspace roles')
    setModules(emptyModules())
    setFormError('')
    setDialogOpen(true)
  }

  function openEditPlan(plan: AdminPlan) {
    setEditingPlanId(plan.id)
    setName(plan.name)
    setTagline(plan.tagline)
    setMonthlyPriceUsd(String(plan.monthlyPriceUsd))
    setYearlyPriceUsd(String(plan.yearlyPriceUsd))
    setMaxSeats(String(plan.maxSeats))
    setStorageGb(String(plan.storageGb))
    setFeaturesText(plan.features.join('\n'))
    setModules({ ...plan.modules })
    setFormError('')
    setDialogOpen(true)
  }

  function toggleModule(key: ModuleKey) {
    setModules((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault()
    if (name.trim().length < 2) {
      setFormError('Plan name is required.')
      return
    }
    const monthly = Number(monthlyPriceUsd)
    const yearly = Number(yearlyPriceUsd)
    const seats = Math.max(1, Number(maxSeats) || 1)
    const storage = Math.max(1, Number(storageGb) || 1)
    if (Number.isNaN(monthly) || Number.isNaN(yearly) || monthly < 0 || yearly < 0) {
      setFormError('Enter valid non-negative USD pricing.')
      return
    }
    const features = featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    setSaving(true)
    setFormError('')
    try {
      const body = {
        name: name.trim(),
        tagline: tagline.trim() || 'Custom BizOS 360 subscription tier',
        monthlyPriceUsd: monthly,
        yearlyPriceUsd: yearly,
        maxSeats: seats,
        storageGb: storage,
        features,
        modules,
      }
      if (editingPlanId) {
        const res = await apiFetch<{ plan: AdminPlan }>(`/api/admin/plans/${editingPlanId}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        })
        setPlans((prev) => prev.map((p) => (p.id === editingPlanId ? res.plan : p)))
        notify(`Updated ${res.plan.name} plan`)
      } else {
        const res = await apiFetch<{ plan: AdminPlan }>('/api/admin/plans', {
          method: 'POST',
          body: JSON.stringify({ ...body, active: true }),
        })
        setPlans((prev) => [...prev, res.plan])
        notify(`Created ${res.plan.name} plan`)
      }
      setDialogOpen(false)
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Unable to save plan.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminShell
      title="Plans & Subscriptions"
      subtitle="Configure subscription tiers, monthly/yearly pricing, module access and tenant renewals."
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border bg-card p-1 shadow-(--shadow-card)">
          <button
            type="button"
            onClick={() => setActiveTab('plans')}
            className={cn(
              'rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors',
              activeTab === 'plans' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Subscription Plans ({plans.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('subscriptions')}
            className={cn(
              'rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors',
              activeTab === 'subscriptions'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            Workspace Subscriptions ({subscriptions.length})
          </button>
        </div>

        <button
          type="button"
          onClick={openCreatePlan}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
        >
          <Plus className="size-4" />
          Create plan
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center text-sm text-muted-foreground">
          Loading plans &amp; subscriptions…
        </div>
      ) : activeTab === 'plans' ? (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <article
              key={plan.id}
              className={cn(
                'reveal flex flex-col justify-between rounded-2xl border bg-card p-5 shadow-(--shadow-card)',
                plan.highlighted ? 'border-primary/40 ring-1 ring-primary/15' : 'border-border',
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-foreground">{plan.name}</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">{plan.tagline}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditPlan(plan)}
                    aria-label={`Edit ${plan.name} plan`}
                    className="flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                </div>

                <div className="mt-4 flex items-baseline gap-2 border-b border-border pb-4">
                  <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                    ${plan.monthlyPriceUsd}
                  </span>
                  <span className="text-xs text-muted-foreground">/mo</span>
                  <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
                    ${plan.yearlyPriceUsd}/yr
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span>Seats: <strong className="text-foreground">{plan.maxSeats}</strong></span>
                  <span>Storage: <strong className="text-foreground">{plan.storageGb} GB</strong></span>
                </div>

                <ul className="mt-4 flex flex-col gap-2">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-foreground">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 border-t border-border pt-3">
                  <p className="mb-2 text-[11px] font-semibold text-muted-foreground uppercase">Enabled Modules</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_PLATFORM_MODULES.map((mod) => (
                      <span
                        key={mod.key}
                        className={cn(
                          'rounded-md px-2 py-0.5 text-[10px] font-semibold',
                          plan.modules[mod.key]
                            ? 'bg-secondary text-primary'
                            : 'bg-muted text-muted-foreground line-through opacity-60',
                        )}
                      >
                        {mod.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openEditPlan(plan)}
                className="mt-5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted"
              >
                <Pencil className="size-3.5" />
                Configure Plan &amp; Modules
              </button>
            </article>
          ))}
        </section>
      ) : (
        <>
          <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={subQuery}
                  onChange={(e) => setSubQuery(e.target.value)}
                  placeholder="Search workspace, owner email or plan…"
                  className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'active', 'trialing', 'expired', 'cancelled'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSubFilter(st)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-medium capitalize',
                      subFilter === st
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Workspace</th>
                    <th className="px-4 py-3.5 font-semibold">Plan</th>
                    <th className="px-4 py-3.5 font-semibold">Amount</th>
                    <th className="px-4 py-3.5 font-semibold">Status</th>
                    <th className="px-4 py-3.5 font-semibold">Started</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Renews / Ended</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredSubs.map((sub) => (
                    <tr key={sub.id} className="hover:bg-muted/25">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-foreground">{sub.workspaceName}</p>
                        <p className="text-xs text-muted-foreground">{sub.ownerEmail}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="font-medium text-foreground">{sub.planName}</span>
                        <span className="ml-1.5 text-xs text-muted-foreground capitalize">({sub.billingCycle})</span>
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-foreground tabular-nums">
                        ${sub.amountUsd.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize', subStatusBadge[sub.status])}>
                          {sub.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">{sub.startedAt}</td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-muted-foreground">{sub.renewsAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-xl">
          <DialogHeader className="flex-row items-start gap-3.5 border-b border-border px-6 pt-6 pb-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <Layers className="size-5" />
            </span>
            <div>
              <DialogTitle className="text-lg font-semibold">
                {editingPlanId ? `Edit ${name || 'Plan'}` : 'Create Subscription Plan'}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Set monthly/yearly pricing, limits and enabled BizOS 360 modules.
              </DialogDescription>
            </div>
          </DialogHeader>

          <form onSubmit={handleSavePlan} className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
            {formError ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {formError}
              </p>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="plan-name" className="text-xs font-semibold text-foreground">
                  Plan Name
                </label>
                <input id="plan-name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="plan-tag" className="text-xs font-semibold text-foreground">
                  Tagline
                </label>
                <input id="plan-tag" value={tagline} onChange={(e) => setTagline(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="plan-mo" className="text-xs font-semibold text-foreground">
                  Monthly Price (USD)
                </label>
                <input id="plan-mo" type="number" min="0" value={monthlyPriceUsd} onChange={(e) => setMonthlyPriceUsd(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="plan-yr" className="text-xs font-semibold text-foreground">
                  Yearly Price (USD)
                </label>
                <input id="plan-yr" type="number" min="0" value={yearlyPriceUsd} onChange={(e) => setYearlyPriceUsd(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="plan-seats" className="text-xs font-semibold text-foreground">
                  Max Workspace Seats
                </label>
                <input id="plan-seats" type="number" min="1" value={maxSeats} onChange={(e) => setMaxSeats(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="plan-storage" className="text-xs font-semibold text-foreground">
                  Storage Quota (GB)
                </label>
                <input id="plan-storage" type="number" min="1" value={storageGb} onChange={(e) => setStorageGb(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-foreground">Module Access Control</span>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-background p-3">
                {ALL_PLATFORM_MODULES.map((mod) => (
                  <label key={mod.key} className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                    <Checkbox checked={modules[mod.key]} onCheckedChange={() => toggleModule(mod.key)} />
                    <span>{mod.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="plan-features" className="text-xs font-semibold text-foreground">
                Included Features (one per line)
              </label>
              <textarea
                id="plan-features"
                rows={3}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                className={`${inputClass} h-auto resize-none py-2`}
              />
            </div>

            <DialogFooter className="-mx-6 -mb-5 mt-1 rounded-b-2xl border-t border-border bg-muted/50 px-6 py-4">
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {saving ? 'Saving…' : editingPlanId ? 'Save Plan Changes' : 'Create Plan'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ToastBanner message={message} onDismiss={dismiss} />
    </AdminShell>
  )
}
