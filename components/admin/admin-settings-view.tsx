'use client'

import { Globe, KeyRound, Laptop, Shield, UserCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AdminShell } from '@/components/admin/admin-shell'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Checkbox } from '@/components/ui/checkbox'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

type SettingsTab = 'profile' | 'security' | 'sessions' | 'platform'

type AdminSessionItem = {
  id: string
  device: string
  location: string
  lastSeen: string
  current: boolean
}

type AdminSettingsPayload = {
  profile: { ownerName: string; ownerEmail: string; timezone: string }
  security: { enforceMfa: boolean; strictCookieOrigin: boolean; logAdminSignins: boolean }
  platform: { allowSignups: boolean; maintenanceMode: boolean; trialDays: number; supportEmail: string }
  sessions: AdminSessionItem[]
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none'

export function AdminSettingsView() {
  const [tab, setTab] = useState<SettingsTab>('profile')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { message, notify, dismiss } = useToast()

  const [ownerName, setOwnerName] = useState('BizOS 360 Owner')
  const [ownerEmail, setOwnerEmail] = useState('owner@bizos360.com')
  const [timezone, setTimezone] = useState('UTC+05:30')

  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [pwError, setPwError] = useState('')
  const [enforceMfa, setEnforceMfa] = useState(true)
  const [strictCookieOrigin, setStrictCookieOrigin] = useState(true)
  const [logAdminSignins, setLogAdminSignins] = useState(true)

  const [sessions, setSessions] = useState<AdminSessionItem[]>([])

  const [allowSignups, setAllowSignups] = useState(true)
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [trialDays, setTrialDays] = useState('14')
  const [supportEmail, setSupportEmail] = useState('support@bizos360.com')

  useEffect(() => {
    let active = true
    apiFetch<AdminSettingsPayload>('/api/admin/settings')
      .then((res) => {
        if (!active) return
        setOwnerName(res.profile.ownerName)
        setOwnerEmail(res.profile.ownerEmail)
        setTimezone(res.profile.timezone)
        setEnforceMfa(res.security.enforceMfa)
        setStrictCookieOrigin(res.security.strictCookieOrigin)
        setLogAdminSignins(res.security.logAdminSignins)
        setAllowSignups(res.platform.allowSignups)
        setMaintenanceMode(res.platform.maintenanceMode)
        setTrialDays(String(res.platform.trialDays))
        setSupportEmail(res.platform.supportEmail)
        setSessions(res.sessions)
      })
      .catch((err) => {
        if (active) notify(err instanceof ApiClientError ? err.message : 'Unable to load admin settings.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [notify])

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          section: 'profile',
          ownerName: ownerName.trim(),
          ownerEmail: ownerEmail.trim().toLowerCase(),
          timezone: timezone.trim(),
        }),
      })
      notify('Admin profile updated')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to save profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!currentPw || newPw.length < 8) {
      setPwError('Enter current password and a new password of at least 8 characters.')
      return
    }
    if (newPw !== confirmPw) {
      setPwError('New password and confirmation do not match.')
      return
    }
    setPwError('')
    setSaving(true)
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          section: 'password',
          currentPassword: currentPw,
          newPassword: newPw,
        }),
      })
      setCurrentPw('')
      setNewPw('')
      setConfirmPw('')
      notify('Super Admin password updated securely in MongoDB')
    } catch (err) {
      setPwError(err instanceof ApiClientError ? err.message : 'Unable to update password.')
    } finally {
      setSaving(false)
    }
  }

  async function saveSecurityFlags(next: { enforceMfa: boolean; strictCookieOrigin: boolean; logAdminSignins: boolean }) {
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ section: 'security', ...next }),
      })
      notify('Security policies saved')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update security policies.')
    }
  }

  async function revokeSession(id: string) {
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ section: 'revoke_session', sessionId: id }),
      })
      setSessions((prev) => prev.filter((s) => s.id !== id))
      notify('Admin session revoked')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to revoke session.')
    }
  }

  async function handleSavePlatform(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          section: 'platform',
          allowSignups,
          maintenanceMode,
          trialDays: Math.max(0, Number(trialDays) || 0),
          supportEmail: supportEmail.trim().toLowerCase(),
        }),
      })
      notify('Platform configuration saved')
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to save platform settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminShell title="Admin Settings" subtitle="Manage Super Admin profile, security controls, active sessions and platform configuration.">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'profile', label: 'Admin Profile', icon: UserCheck },
          { id: 'security', label: 'Password & Security', icon: KeyRound },
          { id: 'sessions', label: 'Session Management', icon: Laptop },
          { id: 'platform', label: 'Platform Configuration', icon: Globe },
        ].map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as SettingsTab)}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors',
                tab === item.id
                  ? 'border-primary bg-primary text-primary-foreground shadow-(--shadow-card)'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="size-4" />
              {item.label}
            </button>
          )
        })}
      </div>

      {loading ? (
        <div className="max-w-2xl rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Loading administrator configuration…
        </div>
      ) : null}

      {!loading && tab === 'profile' ? (
        <form onSubmit={handleSaveProfile} className="reveal max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card)">
          <h2 className="text-base font-semibold text-foreground">Administrator Profile</h2>
          <p className="mt-1 text-xs text-muted-foreground">Display details for the BizOS 360 Super Admin operator.</p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="adm-name" className="text-xs font-semibold text-foreground">
                Display Name
              </label>
              <input id="adm-name" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="adm-email" className="text-xs font-semibold text-foreground">
                Admin Email
              </label>
              <input id="adm-email" type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="adm-tz" className="text-xs font-semibold text-foreground">
                Preferred Console Timezone
              </label>
              <input id="adm-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-border pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Profile'}
            </button>
          </div>
        </form>
      ) : null}

      {!loading && tab === 'security' ? (
        <div className="grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={handlePasswordSubmit} className="reveal rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card)">
            <h2 className="text-base font-semibold text-foreground">Change Admin Password</h2>
            <p className="mt-1 text-xs text-muted-foreground">Hashed with bcryptjs and stored securely in MongoDB.</p>

            <div className="mt-4 flex flex-col gap-3">
              {pwError ? (
                <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                  {pwError}
                </p>
              ) : null}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pw-cur" className="text-xs font-semibold">Current Password</label>
                <input id="pw-cur" type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pw-new" className="text-xs font-semibold">New Password</label>
                <input id="pw-new" type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pw-conf" className="text-xs font-semibold">Confirm New Password</label>
                <input id="pw-conf" type="password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="mt-5 flex justify-end border-t border-border pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {saving ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </form>

          <section className="reveal rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card)">
            <div className="flex items-center gap-2">
              <Shield className="size-4 text-primary" />
              <h2 className="text-base font-semibold text-foreground">Security Policies</h2>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Live enforcement options persisted for the Super Admin session guard.</p>

            <div className="mt-5 flex flex-col gap-4">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3.5">
                <Checkbox
                  checked={enforceMfa}
                  onCheckedChange={(c) => {
                    const next = Boolean(c)
                    setEnforceMfa(next)
                    void saveSecurityFlags({ enforceMfa: next, strictCookieOrigin, logAdminSignins })
                  }}
                  className="mt-0.5"
                />
                <div>
                  <p className="text-xs font-semibold text-foreground">Require two-step verification on new browsers</p>
                  <p className="text-[11px] text-muted-foreground">Track session policy preference in platform security config.</p>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3.5">
                <Checkbox
                  checked={strictCookieOrigin}
                  onCheckedChange={(c) => {
                    const next = Boolean(c)
                    setStrictCookieOrigin(next)
                    void saveSecurityFlags({ enforceMfa, strictCookieOrigin: next, logAdminSignins })
                  }}
                  className="mt-0.5"
                />
                <div>
                  <p className="text-xs font-semibold text-foreground">Strict HttpOnly SameSite cookie binding</p>
                  <p className="text-[11px] text-muted-foreground">Isolates admin cookies from normal workspace user cookies.</p>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3.5">
                <Checkbox
                  checked={logAdminSignins}
                  onCheckedChange={(c) => {
                    const next = Boolean(c)
                    setLogAdminSignins(next)
                    void saveSecurityFlags({ enforceMfa, strictCookieOrigin, logAdminSignins: next })
                  }}
                  className="mt-0.5"
                />
                <div>
                  <p className="text-xs font-semibold text-foreground">Record all admin login &amp; logout activity</p>
                  <p className="text-[11px] text-muted-foreground">Appends sanitized metadata entries to Activity Logs.</p>
                </div>
              </label>
            </div>
          </section>
        </div>
      ) : null}

      {!loading && tab === 'sessions' ? (
        <section className="reveal max-w-3xl overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
          <header className="border-b border-border px-6 py-4">
            <h2 className="text-base font-semibold text-foreground">Active Admin Sessions</h2>
            <p className="text-xs text-muted-foreground">Active Super Admin browser sessions verified against MongoDB.</p>
          </header>
          {sessions.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-muted-foreground">No active sessions recorded.</div>
          ) : (
            <ul className="divide-y divide-border">
              {sessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-4 px-6 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{s.device}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.location} · {s.lastSeen}
                    </p>
                  </div>
                  {s.current ? (
                    <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary">
                      Current Session
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void revokeSession(s.id)}
                      className="inline-flex h-8 shrink-0 items-center rounded-lg border border-destructive/30 bg-destructive/10 px-3 text-xs font-semibold text-destructive hover:bg-destructive hover:text-white"
                    >
                      Revoke
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {!loading && tab === 'platform' ? (
        <form onSubmit={handleSavePlatform} className="reveal max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-(--shadow-card)">
          <h2 className="text-base font-semibold text-foreground">Platform Configuration</h2>
          <p className="mt-1 text-xs text-muted-foreground">Global operational switches across BizOS 360.</p>

          <div className="mt-5 flex flex-col gap-4">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-background p-4">
              <div>
                <p className="text-xs font-semibold text-foreground">Allow New Workspace Registrations</p>
                <p className="text-[11px] text-muted-foreground">Controls public `/signup` onboarding availability.</p>
              </div>
              <Checkbox checked={allowSignups} onCheckedChange={(c) => setAllowSignups(Boolean(c))} />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-background p-4">
              <div>
                <p className="text-xs font-semibold text-foreground">Scheduled Maintenance Banner</p>
                <p className="text-[11px] text-muted-foreground">Displays a non-blocking maintenance notice in workspace headers.</p>
              </div>
              <Checkbox checked={maintenanceMode} onCheckedChange={(c) => setMaintenanceMode(Boolean(c))} />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="cfg-trial" className="text-xs font-semibold text-foreground">
                  Default Trial Length (Days)
                </label>
                <input id="cfg-trial" type="number" min="0" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="cfg-sup" className="text-xs font-semibold text-foreground">
                  Global Support Email
                </label>
                <input id="cfg-sup" type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className={inputClass} />
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-border pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Platform Settings'}
            </button>
          </div>
        </form>
      ) : null}

      <ToastBanner message={message} onDismiss={dismiss} />
    </AdminShell>
  )
}
