'use client'

import {
  Bell,
  Building2,
  Check,
  CreditCard,
  Globe,
  Lock,
  LogOut,
  Palette,
  Plus,
  Shield,
  Upload,
  User,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { logoutSession, refreshSession, useSession } from '@/lib/client/session'
import { getPlan } from '@/lib/plans-data'
import { cn } from '@/lib/utils'

const tabs = [
  { id: 'workspace', label: 'Workspace Profile', icon: Building2 },
  { id: 'profile', label: 'User Profile', icon: User },
  { id: 'roles', label: 'Team & Roles', icon: Users },
  { id: 'billing', label: 'Subscription & Billing', icon: CreditCard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'localization', label: 'Currency & Locale', icon: Globe },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'security', label: 'Account & Security', icon: Shield },
] as const

type SettingsTab = (typeof tabs)[number]['id']

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

type SettingsPayload = {
  user: {
    name: string
    email: string
    initials: string
    phone: string
    location: string
    avatarUrl: string
    twoFactorEnabled: boolean
  }
  membership: {
    role: 'Owner' | 'Admin' | 'Manager' | 'Employee'
    jobTitle: string
  }
  workspace: {
    id: string
    name: string
    legalName: string
    taxId: string
    billingEmail: string
    address: string
    logoUrl: string
    defaultInviteRole: 'Admin' | 'Manager' | 'Employee'
    locale: {
      currency: string
      language: string
      timezone: string
      dateFormat: string
      weekStart: string
    }
    appearance: {
      density: 'comfortable' | 'compact'
      showBadges: boolean
      subtleMotion: boolean
    }
    notifications: {
      overdueInvoices: boolean
      riskMilestones: boolean
      leaveApprovals: boolean
      clientRenewals: boolean
      weeklyDigest: boolean
    }
  }
  subscription: {
    planId: 'free' | 'starter' | 'professional' | 'business'
    billingCycle: 'monthly' | 'yearly'
    status: string
    seatLimit: number
  } | null
  seatUsage?: number
  roleCounts?: {
    Owner: number
    Admin: number
    Manager: number
    Employee: number
  }
}

export function SettingsWorkspace() {
  const router = useRouter()
  const session = useSession()
  const [tab, setTab] = useState<SettingsTab>('workspace')
  const { message, notify, dismiss } = useToast()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<'logo' | 'avatar' | null>(null)

  const [memberRole, setMemberRole] = useState<'Owner' | 'Admin' | 'Manager' | 'Employee'>('Employee')
  const [seatUsage, setSeatUsage] = useState(1)
  const [roleCounts, setRoleCounts] = useState({ Owner: 1, Admin: 0, Manager: 0, Employee: 0 })

  const [workspaceName, setWorkspaceName] = useState('')
  const [wsConfig, setWsConfig] = useState({
    legalName: '',
    taxId: '',
    billingEmail: '',
    address: '',
    logoUrl: '',
  })
  const [newWorkspaceName, setNewWorkspaceName] = useState('')
  const [creatingWorkspace, setCreatingWorkspace] = useState(false)

  const [userForm, setUserForm] = useState({
    fullName: '',
    jobTitle: '',
    email: '',
    initials: 'U',
    phone: '',
    location: '',
    avatarUrl: '',
  })

  const [defaultInviteRole, setDefaultInviteRole] = useState<'Admin' | 'Manager' | 'Employee'>('Employee')
  const [localeConfig, setLocaleConfig] = useState({
    currency: 'USD',
    language: 'en-US',
    timezone: 'Europe/London',
    dateFormat: 'MMM D, YYYY',
    weekStart: 'Monday',
  })
  const [prefs, setPrefs] = useState({
    overdueInvoices: true,
    riskMilestones: true,
    leaveApprovals: true,
    clientRenewals: true,
    weeklyDigest: false,
  })
  const [appearance, setAppearance] = useState<{
    density: 'comfortable' | 'compact'
    showBadges: boolean
    subtleMotion: boolean
  }>({
    density: 'comfortable',
    showBadges: true,
    subtleMotion: true,
  })

  const [subscription, setSubscription] = useState<SettingsPayload['subscription']>(null)
  const [twoFactor, setTwoFactor] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [nextPw, setNextPw] = useState('')

  const applySettingsPayload = useCallback((res: SettingsPayload) => {
    setMemberRole(res.membership.role)
    setSeatUsage(res.seatUsage ?? 1)
    if (res.roleCounts) setRoleCounts(res.roleCounts)

    setWorkspaceName(res.workspace.name || '')
    setWsConfig({
      legalName: res.workspace.legalName || '',
      taxId: res.workspace.taxId || '',
      billingEmail: res.workspace.billingEmail || '',
      address: res.workspace.address || '',
      logoUrl: res.workspace.logoUrl || '',
    })

    setUserForm({
      fullName: res.user.name || '',
      jobTitle: res.membership.jobTitle || '',
      email: res.user.email || '',
      initials: res.user.initials || 'U',
      phone: res.user.phone || '',
      location: res.user.location || '',
      avatarUrl: res.user.avatarUrl || '',
    })

    setDefaultInviteRole(res.workspace.defaultInviteRole || 'Employee')
    setLocaleConfig({
      currency: res.workspace.locale?.currency || 'USD',
      language: res.workspace.locale?.language || 'en-US',
      timezone: res.workspace.locale?.timezone || 'Europe/London',
      dateFormat: res.workspace.locale?.dateFormat || 'MMM D, YYYY',
      weekStart: res.workspace.locale?.weekStart || 'Monday',
    })
    setPrefs({
      overdueInvoices: res.workspace.notifications?.overdueInvoices ?? true,
      riskMilestones: res.workspace.notifications?.riskMilestones ?? true,
      leaveApprovals: res.workspace.notifications?.leaveApprovals ?? true,
      clientRenewals: res.workspace.notifications?.clientRenewals ?? true,
      weeklyDigest: res.workspace.notifications?.weeklyDigest ?? false,
    })
    setAppearance({
      density: res.workspace.appearance?.density || 'comfortable',
      showBadges: res.workspace.appearance?.showBadges ?? true,
      subtleMotion: res.workspace.appearance?.subtleMotion ?? true,
    })
    setSubscription(res.subscription)
    setTwoFactor(Boolean(res.user.twoFactorEnabled))
  }, [])

  const reloadSettings = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await apiFetch<SettingsPayload>('/api/settings')
      applySettingsPayload(res)
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load settings.')
    } finally {
      setLoading(false)
    }
  }, [applySettingsPayload])

  useEffect(() => {
    if (session.loading || !session.authenticated) return
    let active = true
    apiFetch<SettingsPayload>('/api/settings')
      .then((res) => {
        if (!active) return
        applySettingsPayload(res)
        setLoadError(null)
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load settings.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [session.loading, session.authenticated, session.workspace?.id, applySettingsPayload])

  const isAdmin = memberRole === 'Owner' || memberRole === 'Admin'
  const activePlan = getPlan(subscription?.planId || 'free')
  const billingCycle = subscription?.billingCycle || 'monthly'
  const planRate = billingCycle === 'yearly' ? activePlan.yearlyUsd : activePlan.monthlyUsd
  const seatLimit = subscription?.seatLimit || activePlan.seatLimit

  const roleMatrix = [
    { role: 'Owner', scope: 'Full billing, security, workspace creation & all modules', members: roleCounts.Owner },
    { role: 'Admin', scope: 'Manage team, CRM, projects, invoices & workspace settings', members: roleCounts.Admin },
    { role: 'Manager', scope: 'Approve leave, manage projects, tasks & client accounts', members: roleCounts.Manager },
    { role: 'Employee', scope: 'Collaborate on assigned projects, tasks & time off', members: roleCounts.Employee },
  ]

  let previewMoney = '$184,320'
  try {
    previewMoney = new Intl.NumberFormat(localeConfig.language, {
      style: 'currency',
      currency: localeConfig.currency,
      maximumFractionDigits: 0,
    }).format(184320)
  } catch {
    previewMoney = `${localeConfig.currency} 184,320`
  }

  async function handleFileUpload(kind: 'logo' | 'avatar', file?: File | null) {
    if (!file) return
    setUploading(kind)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/uploads', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Upload failed.')
      }
      const url = String(json.data.url)
      if (kind === 'logo') {
        setWsConfig((c) => ({ ...c, logoUrl: url }))
        await apiFetch('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify({ section: 'workspace', workspace: { logoUrl: url } }),
        })
        await refreshSession(true)
        notify('Workspace logo uploaded')
      } else {
        setUserForm((u) => ({ ...u, avatarUrl: url }))
        await apiFetch('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify({ section: 'profile', profile: { avatarUrl: url } }),
        })
        await refreshSession(true)
        notify('Profile photo uploaded')
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to upload file.')
    } finally {
      setUploading(null)
    }
  }

  async function saveWorkspace(e: React.FormEvent) {
    e.preventDefault()
    if (!workspaceName.trim()) {
      notify('Workspace name cannot be empty')
      return
    }
    setSaving(true)
    try {
      await apiFetch('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          section: 'workspace',
          workspace: {
            name: workspaceName.trim(),
            legalName: wsConfig.legalName.trim(),
            taxId: wsConfig.taxId.trim(),
            billingEmail: wsConfig.billingEmail.trim() || undefined,
            address: wsConfig.address.trim(),
            logoUrl: wsConfig.logoUrl.trim(),
          },
        }),
      })
      await refreshSession(true)
      notify('Workspace profile saved')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to save workspace profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault()
    if (newWorkspaceName.trim().length < 2) {
      notify('Workspace name must be at least 2 characters')
      return
    }
    setCreatingWorkspace(true)
    try {
      await apiFetch('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name: newWorkspaceName.trim() }),
      })
      setNewWorkspaceName('')
      await refreshSession(true)
      await reloadSettings()
      router.refresh()
      notify('New workspace created and activated')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to create workspace.')
    } finally {
      setCreatingWorkspace(false)
    }
  }

  async function saveUserProfile(e: React.FormEvent) {
    e.preventDefault()
    if (userForm.fullName.trim().length < 2) {
      notify('Enter a valid full name')
      return
    }
    setSaving(true)
    try {
      await apiFetch('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          section: 'profile',
          profile: {
            name: userForm.fullName.trim(),
            jobTitle: userForm.jobTitle.trim(),
            phone: userForm.phone.trim(),
            location: userForm.location.trim(),
            avatarUrl: userForm.avatarUrl.trim(),
          },
        }),
      })
      await refreshSession(true)
      notify('User profile updated')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update user profile.')
    } finally {
      setSaving(false)
    }
  }

  async function saveSection(section: 'notifications' | 'localization' | 'appearance' | 'roles', payload: Record<string, unknown>, toast: string) {
    setSaving(true)
    try {
      await apiFetch('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({ section, ...payload }),
      })
      await refreshSession(true)
      notify(toast)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to save settings.')
    } finally {
      setSaving(false)
    }
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault()
    if (!currentPw || nextPw.length < 8) {
      notify('Enter current password and at least 8 characters for new password')
      return
    }
    setSaving(true)
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: currentPw, newPassword: nextPw }),
      })
      setCurrentPw('')
      setNextPw('')
      notify('Password updated successfully')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update password.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="h-20 w-72 animate-pulse rounded-2xl bg-muted" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[248px_1fr]">
          <div className="h-72 animate-pulse rounded-2xl bg-muted" />
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-10 text-center">
        <p className="text-sm font-medium text-destructive">{loadError}</p>
        <button
          type="button"
          onClick={() => void reloadSettings()}
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <>
      <section className="reveal flex flex-col gap-2">
        <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Administration</p>
        <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">Settings</h2>
        <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
          Manage your workspace identity, user profile, roles, subscription plan, locale defaults, appearance and security.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[248px_1fr]">
        <nav aria-label="Settings sections" className="flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:pb-0">
          {tabs.map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors',
                  active ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-card hover:text-foreground',
                )}
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="reveal rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card)">
          {tab === 'workspace' ? (
            <div className="flex flex-col gap-6">
              <form onSubmit={saveWorkspace} className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                  <div className="flex items-center gap-4">
                    {wsConfig.logoUrl ? (
                      <img
                        src={wsConfig.logoUrl}
                        alt={workspaceName}
                        className="size-12 rounded-xl border border-border object-cover"
                      />
                    ) : (
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-sm font-bold text-gold-foreground">
                        {workspaceName.slice(0, 2).toUpperCase() || 'WS'}
                      </span>
                    )}
                    <div>
                      <h3 className="text-base font-semibold text-foreground">Workspace Profile</h3>
                      <p className="text-sm text-muted-foreground">Shown across top navigation, client portals and invoice headers.</p>
                    </div>
                  </div>
                  {isAdmin ? (
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted">
                      <Upload className="size-3.5 text-primary" aria-hidden="true" />
                      {uploading === 'logo' ? 'Uploading…' : 'Upload logo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploading !== null}
                        onChange={(e) => void handleFileUpload('logo', e.target.files?.[0])}
                        className="sr-only"
                      />
                    </label>
                  ) : null}
                </div>

                {!isAdmin ? (
                  <p className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                    Viewing in read-only mode. Only Workspace Owners and Admins can update workspace-wide profile fields.
                  </p>
                ) : null}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="set-ws" className="text-xs font-semibold text-foreground">
                      Workspace name
                    </label>
                    <input
                      id="set-ws"
                      disabled={!isAdmin}
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="set-legal" className="text-xs font-semibold text-foreground">
                      Registered legal entity
                    </label>
                    <input
                      id="set-legal"
                      disabled={!isAdmin}
                      value={wsConfig.legalName}
                      onChange={(e) => setWsConfig((c) => ({ ...c, legalName: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="set-tax" className="text-xs font-semibold text-foreground">
                      VAT / Tax ID
                    </label>
                    <input
                      id="set-tax"
                      disabled={!isAdmin}
                      value={wsConfig.taxId}
                      onChange={(e) => setWsConfig((c) => ({ ...c, taxId: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="set-email" className="text-xs font-semibold text-foreground">
                      Billing contact email
                    </label>
                    <input
                      id="set-email"
                      type="email"
                      disabled={!isAdmin}
                      value={wsConfig.billingEmail}
                      onChange={(e) => setWsConfig((c) => ({ ...c, billingEmail: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label htmlFor="set-addr" className="text-xs font-semibold text-foreground">
                      Headquarters address
                    </label>
                    <input
                      id="set-addr"
                      disabled={!isAdmin}
                      value={wsConfig.address}
                      onChange={(e) => setWsConfig((c) => ({ ...c, address: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                </div>
                {isAdmin ? (
                  <div className="flex justify-end border-t border-border pt-4">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90 disabled:opacity-50"
                    >
                      <Check className="size-4" aria-hidden="true" />
                      {saving ? 'Saving…' : 'Save workspace'}
                    </button>
                  </div>
                ) : null}
              </form>

              <form onSubmit={handleCreateWorkspace} className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-end">
                <div className="flex flex-1 flex-col gap-1.5">
                  <label htmlFor="create-ws-name" className="text-xs font-semibold text-foreground">
                    Create another company workspace
                  </label>
                  <input
                    id="create-ws-name"
                    value={newWorkspaceName}
                    onChange={(e) => setNewWorkspaceName(e.target.value)}
                    placeholder="e.g. Horizon Advisory EMEA"
                    className={inputClass}
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingWorkspace || !newWorkspaceName.trim()}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-foreground hover:border-primary/40 hover:bg-secondary/50 disabled:opacity-50"
                >
                  <Plus className="size-3.5 text-primary" aria-hidden="true" />
                  {creatingWorkspace ? 'Creating…' : 'Create & switch'}
                </button>
              </form>
            </div>
          ) : null}

          {tab === 'profile' ? (
            <form onSubmit={saveUserProfile} className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
                <div className="flex items-center gap-4">
                  {userForm.avatarUrl ? (
                    <img
                      src={userForm.avatarUrl}
                      alt={userForm.fullName}
                      className="size-14 rounded-full border border-border object-cover"
                    />
                  ) : (
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground">
                      {userForm.initials}
                    </span>
                  )}
                  <div>
                    <h3 className="text-base font-semibold text-foreground">User Profile</h3>
                    <p className="text-sm text-muted-foreground">Personal details synced across your session navbar and activity logs.</p>
                  </div>
                </div>
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted">
                  <Upload className="size-3.5 text-primary" aria-hidden="true" />
                  {uploading === 'avatar' ? 'Uploading…' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading !== null}
                    onChange={(e) => void handleFileUpload('avatar', e.target.files?.[0])}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="up-name" className="text-xs font-semibold text-foreground">
                    Full name
                  </label>
                  <input
                    id="up-name"
                    value={userForm.fullName}
                    onChange={(e) => setUserForm((u) => ({ ...u, fullName: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="up-role" className="text-xs font-semibold text-foreground">
                    Job title
                  </label>
                  <input
                    id="up-role"
                    value={userForm.jobTitle}
                    onChange={(e) => setUserForm((u) => ({ ...u, jobTitle: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="up-email" className="text-xs font-semibold text-foreground">
                    Email address
                  </label>
                  <input id="up-email" type="email" disabled value={userForm.email} className={`${inputClass} opacity-75`} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="up-phone" className="text-xs font-semibold text-foreground">
                    Phone
                  </label>
                  <input
                    id="up-phone"
                    value={userForm.phone}
                    onChange={(e) => setUserForm((u) => ({ ...u, phone: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor="up-loc" className="text-xs font-semibold text-foreground">
                    Primary office / Location
                  </label>
                  <input
                    id="up-loc"
                    value={userForm.location}
                    onChange={(e) => setUserForm((u) => ({ ...u, location: e.target.value }))}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90 disabled:opacity-50"
                >
                  <Check className="size-4" aria-hidden="true" />
                  {saving ? 'Saving…' : 'Save profile'}
                </button>
              </div>
            </form>
          ) : null}

          {tab === 'roles' ? (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Team &amp; Role Management</h3>
                  <p className="text-sm text-muted-foreground">Role-based access controls across CRM, projects and billing.</p>
                </div>
                <Link
                  href="/team"
                  className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  Manage members →
                </Link>
              </div>

              <div className="flex flex-col gap-1.5 sm:max-w-xs">
                <label htmlFor="def-role" className="text-xs font-semibold text-foreground">
                  Default role for new invitations
                </label>
                <Select
                  disabled={!isAdmin}
                  value={defaultInviteRole}
                  onValueChange={(v) => {
                    if (!v) return
                    const roleVal = v as 'Admin' | 'Manager' | 'Employee'
                    setDefaultInviteRole(roleVal)
                    void saveSection('roles', { defaultInviteRole: roleVal }, `Default invite role set to ${roleVal}`)
                  }}
                >
                  <SelectTrigger id="def-role" className="h-10! w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['Admin', 'Manager', 'Employee'] as const).map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <ul className="divide-y divide-border rounded-xl border border-border">
                {roleMatrix.map((r) => (
                  <li key={r.role} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{r.role}</p>
                      <p className="text-xs text-muted-foreground">{r.scope}</p>
                    </div>
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-xs font-semibold text-primary">
                      {r.members} {r.members === 1 ? 'seat' : 'seats'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {tab === 'billing' ? (
            <div className="flex flex-col gap-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{activePlan.name} Plan</h3>
                  <p className="text-sm text-muted-foreground">{activePlan.tagline}</p>
                </div>
                <span className="rounded-full bg-gold-soft px-3 py-1 font-mono text-xs font-semibold text-gold-foreground capitalize">
                  {subscription?.status || 'active'} · {billingCycle}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Seat usage</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
                    {seatUsage} / {seatLimit}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Plan rate</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-primary tabular-nums">${planRate} USD</p>
                </div>
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Billing cycle</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-foreground capitalize">{billingCycle}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-4">
                <p className="text-sm text-muted-foreground">Upgrade, downgrade or switch between monthly and yearly billing.</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/pricing"
                    className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    Compare plans
                  </Link>
                  <Link
                    href={`/checkout?plan=${activePlan.id}&billing=${billingCycle}`}
                    className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    Change subscription
                  </Link>
                  <Link
                    href="/invoices"
                    className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-primary hover:bg-secondary/50"
                  >
                    Invoice ledger
                  </Link>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'notifications' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void saveSection('notifications', { notifications: prefs }, 'Notification preferences saved')
              }}
              className="flex flex-col gap-5"
            >
              <div className="border-b border-border pb-4">
                <h3 className="text-base font-semibold text-foreground">Smart Action &amp; Digest Alerts</h3>
                <p className="text-sm text-muted-foreground">Control which operational signals trigger notifications.</p>
              </div>
              <ul className="divide-y divide-border">
                {[
                  { key: 'overdueInvoices', title: 'Overdue invoice alerts', desc: 'Trigger critical alerts when an invoice is 14+ days past due.' },
                  { key: 'riskMilestones', title: 'At-risk project milestones', desc: 'Notify when milestone dates slip or downstream tasks are blocked.' },
                  { key: 'leaveApprovals', title: 'Leave & coverage requests', desc: 'Alert managers when PTO overlaps active client delivery windows.' },
                  { key: 'clientRenewals', title: 'Upcoming retainer renewals', desc: 'Remind account owners 14 days before contract expiration.' },
                  { key: 'weeklyDigest', title: 'Monday executive summary', desc: 'Weekly revenue, utilization and pipeline recap.' },
                ].map((item) => {
                  const k = item.key as keyof typeof prefs
                  return (
                    <li key={item.key} className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{item.title}</p>
                        <p className="text-xs text-muted-foreground">{item.desc}</p>
                      </div>
                      <Checkbox
                        aria-label={item.title}
                        disabled={!isAdmin}
                        checked={prefs[k]}
                        onCheckedChange={(checked) => setPrefs((p) => ({ ...p, [k]: Boolean(checked) }))}
                      />
                    </li>
                  )
                })}
              </ul>
              {isAdmin ? (
                <div className="flex justify-end border-t border-border pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90 disabled:opacity-50"
                  >
                    <Check className="size-4" aria-hidden="true" />
                    {saving ? 'Saving…' : 'Save preferences'}
                  </button>
                </div>
              ) : null}
            </form>
          ) : null}

          {tab === 'localization' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void saveSection('localization', { locale: localeConfig }, 'Currency & locale settings saved')
              }}
              className="flex flex-col gap-5"
            >
              <div className="border-b border-border pb-4">
                <h3 className="text-base font-semibold text-foreground">Currency, Language, Date &amp; Timezone</h3>
                <p className="text-sm text-muted-foreground">Standardize international reporting and regional calendar defaults.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="loc-curr" className="text-xs font-semibold text-foreground">
                    Reporting currency
                  </label>
                  <Select
                    disabled={!isAdmin}
                    value={localeConfig.currency}
                    onValueChange={(v) => v && setLocaleConfig((c) => ({ ...c, currency: v }))}
                  >
                    <SelectTrigger id="loc-curr" className="h-10! w-full bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD ($) — US Dollar</SelectItem>
                      <SelectItem value="EUR">EUR (€) — Euro</SelectItem>
                      <SelectItem value="GBP">GBP (£) — British Pound</SelectItem>
                      <SelectItem value="AED">AED — UAE Dirham</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="loc-lang" className="text-xs font-semibold text-foreground">
                    Language &amp; number format
                  </label>
                  <Select
                    disabled={!isAdmin}
                    value={localeConfig.language}
                    onValueChange={(v) => v && setLocaleConfig((c) => ({ ...c, language: v }))}
                  >
                    <SelectTrigger id="loc-lang" className="h-10! w-full bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en-US">English (United States)</SelectItem>
                      <SelectItem value="en-GB">English (United Kingdom)</SelectItem>
                      <SelectItem value="fr-FR">Français (France)</SelectItem>
                      <SelectItem value="de-DE">Deutsch (Deutschland)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="loc-tz" className="text-xs font-semibold text-foreground">
                    Primary timezone
                  </label>
                  <Select
                    disabled={!isAdmin}
                    value={localeConfig.timezone}
                    onValueChange={(v) => v && setLocaleConfig((c) => ({ ...c, timezone: v }))}
                  >
                    <SelectTrigger id="loc-tz" className="h-10! w-full bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Europe/London">Europe/London (GMT+0)</SelectItem>
                      <SelectItem value="America/New_York">America/New_York (EST)</SelectItem>
                      <SelectItem value="Europe/Paris">Europe/Paris (CET)</SelectItem>
                      <SelectItem value="Asia/Dubai">Asia/Dubai (GST)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="loc-date" className="text-xs font-semibold text-foreground">
                    Date format &amp; week start
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      disabled={!isAdmin}
                      value={localeConfig.dateFormat}
                      onValueChange={(v) => v && setLocaleConfig((c) => ({ ...c, dateFormat: v }))}
                    >
                      <SelectTrigger id="loc-date" className="h-10! w-full bg-card">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MMM D, YYYY">Dec 12, 2026</SelectItem>
                        <SelectItem value="DD/MM/YYYY">12/12/2026</SelectItem>
                        <SelectItem value="YYYY-MM-DD">2026-12-12</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select
                      disabled={!isAdmin}
                      value={localeConfig.weekStart}
                      onValueChange={(v) => v && setLocaleConfig((c) => ({ ...c, weekStart: v }))}
                    >
                      <SelectTrigger aria-label="Week start" className="h-10! w-full bg-card">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Monday">Monday</SelectItem>
                        <SelectItem value="Sunday">Sunday</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
                <span className="text-xs font-medium text-muted-foreground">Live formatting preview: </span>
                <span className="font-mono font-semibold text-primary tabular-nums">{previewMoney}</span>
                <span className="mx-2 text-muted-foreground">·</span>
                <span className="font-mono text-xs text-foreground">
                  {localeConfig.dateFormat} ({localeConfig.timezone})
                </span>
              </div>

              {isAdmin ? (
                <div className="flex justify-end border-t border-border pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90 disabled:opacity-50"
                  >
                    <Check className="size-4" aria-hidden="true" />
                    {saving ? 'Saving…' : 'Save locale settings'}
                  </button>
                </div>
              ) : null}
            </form>
          ) : null}

          {tab === 'appearance' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void saveSection('appearance', { appearance }, 'Appearance preferences saved')
              }}
              className="flex flex-col gap-5"
            >
              <div className="border-b border-border pb-4">
                <h3 className="text-base font-semibold text-foreground">Appearance Preferences</h3>
                <p className="text-sm text-muted-foreground">
                  BizOS 360 Ivory &amp; Forest Emerald editorial theme — tune spacing density and motion comfort.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-foreground">Interface density</span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(
                    [
                      { id: 'comfortable', title: 'Comfortable', desc: 'Balanced editorial whitespace across cards and tables.' },
                      { id: 'compact', title: 'Compact', desc: 'Tighter row padding for dense operational reviews.' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAppearance((a) => ({ ...a, density: opt.id }))}
                      className={cn(
                        'rounded-xl border p-4 text-left transition-colors',
                        appearance.density === opt.id ? 'border-primary bg-secondary/40' : 'border-border bg-background hover:bg-muted/50',
                      )}
                    >
                      <p className="text-sm font-semibold text-foreground">{opt.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <ul className="divide-y divide-border">
                <li className="flex items-start justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Show sidebar counter badges</p>
                    <p className="text-xs text-muted-foreground">Display open action and task counts in navigation.</p>
                  </div>
                  <Checkbox
                    checked={appearance.showBadges}
                    onCheckedChange={(c) => setAppearance((a) => ({ ...a, showBadges: Boolean(c) }))}
                  />
                </li>
                <li className="flex items-start justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Subtle entrance transitions</p>
                    <p className="text-xs text-muted-foreground">Automatically disabled if OS reduced motion is active.</p>
                  </div>
                  <Checkbox
                    checked={appearance.subtleMotion}
                    onCheckedChange={(c) => setAppearance((a) => ({ ...a, subtleMotion: Boolean(c) }))}
                  />
                </li>
              </ul>

              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90 disabled:opacity-50"
                >
                  <Check className="size-4" aria-hidden="true" />
                  {saving ? 'Saving…' : 'Save appearance'}
                </button>
              </div>
            </form>
          ) : null}

          {tab === 'security' ? (
            <div className="flex flex-col gap-6">
              <div className="border-b border-border pb-4">
                <h3 className="text-base font-semibold text-foreground">Account &amp; Security</h3>
                <p className="text-sm text-muted-foreground">Session controls, two-factor preference and account password update.</p>
              </div>

              <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background p-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Two-factor authentication (2FA)</p>
                  <p className="text-xs text-muted-foreground">Require authenticator verification when signing in from new devices.</p>
                </div>
                <Checkbox
                  aria-label="Enable two-factor authentication"
                  checked={twoFactor}
                  onCheckedChange={async (c) => {
                    const next = Boolean(c)
                    setTwoFactor(next)
                    try {
                      await apiFetch('/api/settings', {
                        method: 'PATCH',
                        body: JSON.stringify({ section: 'security', twoFactorEnabled: next }),
                      })
                      notify(next ? '2FA preference enabled' : '2FA preference disabled')
                    } catch (err) {
                      setTwoFactor(!next)
                      notify(err instanceof ApiClientError ? err.message : 'Unable to update 2FA setting.')
                    }
                  }}
                />
              </div>

              <form onSubmit={updatePassword} className="grid grid-cols-1 gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
                <div className="flex items-center gap-2 sm:col-span-2">
                  <Lock className="size-4 text-primary" aria-hidden="true" />
                  <h4 className="text-sm font-semibold text-foreground">Change account password</h4>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="sec-cur" className="text-xs font-semibold text-foreground">
                    Current password
                  </label>
                  <input
                    id="sec-cur"
                    type="password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="sec-new" className="text-xs font-semibold text-foreground">
                    New password
                  </label>
                  <input
                    id="sec-new"
                    type="password"
                    value={nextPw}
                    onChange={(e) => setNextPw(e.target.value)}
                    placeholder="Min. 8 characters"
                    className={inputClass}
                  />
                </div>
                <div className="flex justify-end sm:col-span-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {saving ? 'Updating…' : 'Update password'}
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Active Session</p>
                  <p className="text-xs text-muted-foreground">
                    Signed in as {userForm.email} · {memberRole} · Verification:{' '}
                    {session.user?.emailVerified ? 'Verified' : 'Pending'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await logoutSession()
                    router.push('/login?signedOut=1')
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-destructive/30 bg-card px-3.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="size-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
