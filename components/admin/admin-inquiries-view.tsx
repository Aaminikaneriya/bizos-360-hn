'use client'

import { Eye, Mail, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminShell } from '@/components/admin/admin-shell'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { ContactInquiry, InquiryStatus } from '@/lib/admin-data'
import { apiFetch, ApiClientError } from '@/lib/client/api'
import { cn } from '@/lib/utils'

const inquiryStatuses: InquiryStatus[] = ['New', 'Reviewed', 'Replied', 'Archived']

const statusBadge: Record<InquiryStatus, string> = {
  New: 'bg-gold-soft text-gold-foreground',
  Reviewed: 'bg-secondary text-primary',
  Replied: 'bg-primary text-primary-foreground',
  Archived: 'bg-muted text-muted-foreground',
}

export function AdminInquiriesView() {
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all')
  const [selected, setSelected] = useState<ContactInquiry | null>(null)
  const { message, notify, dismiss } = useToast()

  useEffect(() => {
    let active = true
    apiFetch<{ inquiries: ContactInquiry[] }>('/api/admin/inquiries')
      .then((res) => {
        if (active) setInquiries(res.inquiries)
      })
      .catch((err) => {
        if (active) notify(err instanceof ApiClientError ? err.message : 'Unable to load inquiries.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [notify])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return inquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (!q) return true
      return `${item.name} ${item.email} ${item.company} ${item.subject}`.toLowerCase().includes(q)
    })
  }, [inquiries, query, statusFilter])

  async function updateStatus(id: string, nextStatus: InquiryStatus) {
    try {
      await apiFetch(`/api/admin/inquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      setInquiries((prev) => prev.map((x) => (x.id === id ? { ...x, status: nextStatus } : x)))
      if (selected?.id === id) {
        setSelected((prev) => (prev ? { ...prev, status: nextStatus } : null))
      }
      notify(`Inquiry marked as ${nextStatus}`)
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to update inquiry.')
    }
  }

  return (
    <AdminShell title="Contact Inquiries" subtitle="Review incoming sales, enterprise and website contact form requests.">
      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card) sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sender name, company, email or subject…"
            className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', ...inquiryStatuses] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium',
                statusFilter === st
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:text-foreground',
              )}
            >
              {st === 'all' ? 'All' : st}
            </button>
          ))}
        </div>
      </section>

      <section className="reveal overflow-hidden rounded-2xl border border-border bg-card shadow-(--shadow-card)">
        {loading ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">Loading contact inquiries…</div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center text-sm text-muted-foreground">
            {inquiries.length === 0 ? 'No contact inquiries submitted yet.' : 'No contact inquiries match your filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Contact &amp; Company</th>
                  <th className="px-4 py-3.5 font-semibold">Subject</th>
                  <th className="px-4 py-3.5 font-semibold">Team Size</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-4 py-3.5 font-semibold">Submitted</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/25">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-foreground">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.company} · {item.email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-foreground">{item.subject}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">From {item.sourcePage}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-foreground">{item.teamSize}</td>
                    <td className="px-4 py-3.5">
                      <Select value={item.status} onValueChange={(v) => v && updateStatus(item.id, v as InquiryStatus)}>
                        <SelectTrigger className="h-8 w-36 bg-card text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {inquiryStatuses.map((st) => (
                            <SelectItem key={st} value={st} className="text-xs">
                              {st}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">{item.submittedAt}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Eye className="size-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected ? (
            <div className="flex flex-col gap-5 p-6">
              <SheetHeader className="p-0 text-left">
                <span className={cn('w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold', statusBadge[selected.status])}>
                  {selected.status}
                </span>
                <SheetTitle className="mt-1 text-lg font-semibold">{selected.subject}</SheetTitle>
                <SheetDescription>
                  {selected.name} · {selected.company} ({selected.teamSize})
                </SheetDescription>
              </SheetHeader>

              <div className="rounded-xl border border-border bg-background p-4 text-sm leading-relaxed text-foreground">
                {selected.message}
              </div>

              <div className="flex flex-col gap-3 border-t border-border pt-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="size-3.5" />
                    {selected.email}
                  </span>
                  <span className="font-mono">{selected.submittedAt}</span>
                </div>

                <Select value={selected.status} onValueChange={(v) => v && updateStatus(selected.id, v as InquiryStatus)}>
                  <SelectTrigger className="h-10 bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {inquiryStatuses.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <ToastBanner message={message} onDismiss={dismiss} />
    </AdminShell>
  )
}
