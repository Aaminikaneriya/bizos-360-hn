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
  Shield,
  User,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { logoutSession, useSession } from '@/lib/client/session'
import { updateDemoSession, useDemoSession } from '@/lib/demo-session'
import { getPlan } from '@/lib/plans-data'
import { usePersistentState } from '@/lib/use-persistent-state'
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

const roleMatrix = [
  { role: 'Owner', scope: 'Full billing, security, workspace deletion & all modules', members: 1 },
  { role: 'Admin', scope: 'Manage team, CRM, projects, invoices & workspace settings', members: 2 },
  { role: 'Manager', scope: 'Approve leave, manage projects, tasks & client accounts', members: 3 },
  { role: 'Member', scope: 'Collaborate on assigned projects, tasks & time off', members: 4 },
]

export function SettingsWorkspace() {
  const router = useRouter()
  const session = useDemoSession()
  const authSession = useSession()
  const activePlan = getPlan(session.planId)
  const [tab, setTab] = useState<SettingsTab>('workspace')
  const { message, notify, dismiss } = useToast()

  const [wsConfig, setWsConfig] = usePersistentState('bizos_settings_ws_v1', {
    legalName: 'Okafor & Lane Advisory Ltd.',
    taxId: 'GB-384920144',
    billingEmail: 'finance@okaforlane.com',
    address: '40 Gracechurch St, London EC3V 0BT, United Kingdom',
  })
  const [workspaceName, setWorkspaceName] = useState(session.workspace)

  const [userForm, setUserForm] = useState({
    fullName: session.fullName,
    role: session.role,
    email: session.email,
    phone: '+44 20 7946 0101',
    location: 'London, UK',
  })

  const [defaultInviteRole, setDefaultInviteRole] = usePersistentState('bizos_settings_role_v1', 'Member')

  const [localeConfig, setLocaleConfig] = usePersistentState('bizos_settings_locale_v1', {
    currency: 'USD',
    locale: 'en-US',
    timezone: 'Europe/London',
    dateFormat: 'MMM D, YYYY',
    weekStart: 'Monday',
  })

  const [prefs, setPrefs] = usePersistentState('bizos_settings_notif_v1', {
    overdueInvoices: true,
    riskMilestones: true,
    leaveApprovals: true,
    clientRenewals: true,
    weeklyDigest: false,
  })

  const [appearance, setAppearance] = usePersistentState('bizos_settings_appearance_v1', {
    density: 'comfortable' as 'comfortable' | 'compact',
    showBadges: true,
    subtleMotion: true,
  })

  const [twoFactor, setTwoFactor] = usePersistentState('bizos_settings_2fa_v1', true)
  const [currentPw, setCurrentPw] = useState('')
  const [nextPw, setNextPw] = useState('')

  const previewMoney = new Intl.NumberFormat(localeConfig.locale, {
    style: 'currency',
    currency: localeConfig.currency,
    maximumFractionDigits: 0,
  }).format(184320)

  const planRate = session.billingCycle === 'yearly' ? activePlan.yearlyUsd : activePlan.monthlyUsd

  function saveWorkspace(e: React.FormEvent) {
    e.preventDefault()
    if (!workspaceName.trim()) {
      notify('Workspace name cannot be empty')
      return
    }
    updateDemoSession({ workspace: workspaceName.trim() })
    notify('Workspace profile saved')
  }

  function saveUserProfile(e: React.FormEvent) {
    e.preventDefault()
    if (userForm.fullName.trim().length < 2) {
      notify('Enter a valid full name')
      return
    }
    updateDemoSession({
      fullName: userForm.fullName.trim(),
      role: userForm.role.trim() || 'Member',
      email: userForm.email.trim().toLowerCase(),
    })
    notify('User profile updated')
  }

  function updatePassword(e: React.FormEvent) {
    e.preventDefault()
    if (currentPw.length < 4 || nextPw.length < 8) {
      notify('Enter current password and at least 8 characters for new password')
      return
    }
    setCurrentPw('')
    setNextPw('')
    notify('Demo password updated')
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
            <form onSubmit={saveWorkspace} className="flex flex-col gap-5">
              <div className="border-b border-border pb-4">
                <h3 className="text-base font-semibold text-foreground">Workspace Profile</h3>
                <p className="text-sm text-muted-foreground">Shown across top navigation, client portals and invoice headers.</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="set-ws" className="text-xs font-semibold text-foreground">
                    Workspace name
                  </label>
                  <input id="set-ws" value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} className={inputClass} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="set-legal" className="text-xs font-semibold text-foreground">
                    Registered legal entity
                  </label>
                  <input
                    id="set-legal"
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
                    value={wsConfig.address}
                    onChange={(e) => setWsConfig((c) => ({ ...c, address: e.target.value }))}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Save workspace
                </button>
              </div>
            </form>
          ) : null}

          {tab === 'profile' ? (
            <form onSubmit={saveUserProfile} className="flex flex-col gap-5">
              <div className="flex items-center gap-4 border-b border-border pb-4">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground">
                  {session.initials}
                </span>
                <div>
                  <h3 className="text-base font-semibold text-foreground">User Profile</h3>
                  <p className="text-sm text-muted-foreground">Personal details synced across your session navbar and activity logs.</p>
                </div>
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
                    value={userForm.role}
                    onChange={(e) => setUserForm((u) => ({ ...u, role: e.target.value }))}
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="up-email" className="text-xs font-semibold text-foreground">
                    Email address
                  </label>
                  <input
                    id="up-email"
                    type="email"
                    value={userForm.email}
                    onChange={(e) => setUserForm((u) => ({ ...u, email: e.target.value }))}
                    className={inputClass}
                  />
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
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Save profile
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
                  value={defaultInviteRole}
                  onValueChange={(v) => {
                    if (!v) return
                    setDefaultInviteRole(v)
                    notify(`Default invite role set to ${v}`)
                  }}
                >
                  <SelectTrigger id="def-role" className="h-10! w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roleMatrix.map((r) => (
                      <SelectItem key={r.role} value={r.role}>
                        {r.role}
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
                  Active · {session.billingCycle}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Seat limit</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-foreground tabular-nums">
                    10 / {activePlan.seatLimit}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Monthly rate</span>
                  <p className="mt-1 font-mono text-2xl font-semibold text-primary tabular-nums">${planRate} USD</p>
                </div>
                <div className="rounded-xl border border-border bg-background p-4">
                  <span className="text-xs text-muted-foreground">Billing cycle</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-foreground capitalize">{session.billingCycle}</p>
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
                    href={`/checkout?plan=${activePlan.id}&billing=${session.billingCycle}`}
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
                notify('Notification preferences saved')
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
                        checked={prefs[k]}
                        onCheckedChange={(checked) => setPrefs((p) => ({ ...p, [k]: Boolean(checked) }))}
                      />
                    </li>
                  )
                })}
              </ul>
              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Save preferences
                </button>
              </div>
            </form>
          ) : null}

          {tab === 'localization' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                notify('Currency & locale settings saved')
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
                    value={localeConfig.locale}
                    onValueChange={(v) => v && setLocaleConfig((c) => ({ ...c, locale: v }))}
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

              <div className="flex justify-end border-t border-border pt-4">
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Save locale settings
                </button>
              </div>
            </form>
          ) : null}

          {tab === 'appearance' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                notify('Appearance preferences saved')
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
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Save appearance
                </button>
              </div>
            </form>
          ) : null}

          {tab === 'security' ? (
            <div className="flex flex-col gap-6">
              <div className="border-b border-border pb-4">
                <h3 className="text-base font-semibold text-foreground">Account &amp; Security</h3>
                <p className="text-sm text-muted-foreground">Demo session controls, two-factor preference and password update.</p>
              </div>

              <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background p-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Two-factor authentication (2FA)</p>
                  <p className="text-xs text-muted-foreground">Require authenticator verification when signing in from new devices.</p>
                </div>
                <Checkbox
                  aria-label="Enable two-factor authentication"
                  checked={twoFactor}
                  onCheckedChange={(c) => {
                    setTwoFactor(Boolean(c))
                    notify(c ? '2FA preference enabled (demo)' : '2FA preference disabled (demo)')
                  }}
                />
              </div>

              <form onSubmit={updatePassword} className="grid grid-cols-1 gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
                <div className="flex items-center gap-2 sm:col-span-2">
                  <Lock className="size-4 text-primary" aria-hidden="true" />
                  <h4 className="text-sm font-semibold text-foreground">Change demo password</h4>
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
                    className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    Update password
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4">
                <div>
                  <p className="text-sm font-semibold text-foreground">Active Session</p>
                  <p className="text-xs text-muted-foreground">
                    Signed in as {authSession.user?.email ?? '—'} · Verification:{' '}
                    {authSession.user?.emailVerified ? 'Verified' : 'Pending'}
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
