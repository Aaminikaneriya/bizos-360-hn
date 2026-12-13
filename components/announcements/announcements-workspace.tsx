'use client'

import { Check, Megaphone, Pin, Plus, Search, ThumbsUp, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ToastBanner, useToast } from '@/components/shared/toast-banner'
import { usePersistentState } from '@/lib/use-persistent-state'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  announcementCategories,
  initialAnnouncements,
  type Announcement,
  type AnnouncementCategory,
} from '@/lib/announcements-data'
import { getMember } from '@/lib/tasks-data'
import { cn } from '@/lib/utils'

const categoryStyles: Record<AnnouncementCategory, string> = {
  Company: 'bg-secondary text-primary',
  Operations: 'bg-muted text-foreground',
  Policy: 'bg-gold-soft text-gold-foreground',
  'Client Win': 'bg-primary text-primary-foreground',
}

const inputClass =
  'h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground transition-all placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-secondary focus:outline-none'

export function AnnouncementsWorkspace() {
  const [items, setItems] = usePersistentState<Announcement[]>('bizos_announcements_v1', initialAnnouncements)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | AnnouncementCategory>('all')
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [newCategory, setNewCategory] = useState<AnnouncementCategory>('Company')
  const [audience, setAudience] = useState('All team')
  const [pinned, setPinned] = useState(false)
  const [error, setError] = useState('')
  const { message, notify, dismiss } = useToast()

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items
      .filter((a) => {
        if (onlyUnread && !a.unread) return false
        if (category !== 'all' && a.category !== category) return false
        if (!q) return true
        return `${a.title} ${a.body} ${a.audience}`.toLowerCase().includes(q)
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt))
  }, [items, query, category, onlyUnread])

  function handlePublish(e: React.FormEvent) {
    e.preventDefault()
    if (title.trim().length < 4) {
      setError('Enter a clear announcement headline.')
      return
    }
    if (body.trim().length < 10) {
      setError('Write a brief message for your team.')
      return
    }
    const created: Announcement = {
      id: `ann-${Date.now()}`,
      title: title.trim(),
      body: body.trim(),
      category: newCategory,
      authorId: 'ao',
      publishedAt: '2026-12-12',
      audience: audience.trim() || 'All team',
      pinned,
      unread: false,
      acks: 1,
      acked: true,
    }
    setItems((prev) => [created, ...prev])
    setTitle('')
    setBody('')
    setPinned(false)
    setError('')
    setComposerOpen(false)
    notify('Announcement published')
  }

  return (
    <>
      <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Internal Comms</p>
          <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground md:text-[32px]">
            Announcements
          </h2>
          <p className="max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Company-wide updates, client wins, operational cutoffs and policy notices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90 md:self-auto"
        >
          <Plus className="size-4" aria-hidden="true" />
          Publish announcement
        </button>
      </section>

      <section className="reveal flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-(--shadow-card)" style={{ animationDelay: '160ms' }}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <label htmlFor="ann-search" className="sr-only">
              Search announcements
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              id="ann-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notices, policies or audience…"
              className="h-10 w-full rounded-lg border border-border bg-background pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-card focus:ring-4 focus:ring-secondary focus:outline-none"
            />
          </div>

          <button
            type="button"
            aria-pressed={onlyUnread}
            onClick={() => setOnlyUnread((u) => !u)}
            className={cn(
              'inline-flex h-10 items-center gap-2 self-start rounded-lg border px-3 text-sm font-medium transition-colors',
              onlyUnread ? 'border-primary/30 bg-secondary text-primary' : 'border-border bg-card text-foreground hover:bg-muted',
            )}
          >
            Unread only ({items.filter((i) => i.unread).length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', ...announcementCategories] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-xs font-medium transition-all',
                category === cat
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground',
              )}
            >
              {cat === 'all' ? 'All updates' : cat}
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Announcements feed" className="flex flex-col gap-4">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <Megaphone className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">No announcements match your filters</p>
          </div>
        ) : (
          visible.map((ann, idx) => {
            const author = getMember(ann.authorId)
            return (
              <article
                key={ann.id}
                style={{ animationDelay: `${200 + Math.min(idx, 6) * 40}ms` }}
                className={cn(
                  'reveal flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-(--shadow-card)',
                  ann.pinned ? 'border-gold/45' : 'border-border',
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', categoryStyles[ann.category])}>
                      {ann.category}
                    </span>
                    {ann.pinned ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-semibold text-gold-foreground">
                        <Pin className="size-3" aria-hidden="true" />
                        Pinned
                      </span>
                    ) : null}
                    {ann.unread ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-primary">
                        New
                      </span>
                    ) : null}
                    <span className="font-mono text-[11px] text-muted-foreground">{ann.audience}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => prev.map((x) => (x.id === ann.id ? { ...x, pinned: !x.pinned } : x)))
                      }
                      aria-label={ann.pinned ? 'Unpin announcement' : 'Pin announcement'}
                      className={cn(
                        'flex size-8 items-center justify-center rounded-lg transition-colors hover:bg-muted',
                        ann.pinned ? 'text-gold-foreground' : 'text-muted-foreground',
                      )}
                    >
                      <Pin className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setItems((prev) => prev.filter((x) => x.id !== ann.id))
                        notify('Announcement removed')
                      }}
                      aria-label="Delete announcement"
                      className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <h3 className="text-lg font-semibold tracking-tight text-foreground">{ann.title}</h3>
                  <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{ann.body}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                    <span className="flex size-7 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-primary">
                      {author.initials}
                    </span>
                    <span className="font-semibold text-foreground">{author.name}</span>
                    <span>·</span>
                    <time dateTime={ann.publishedAt} className="font-mono">
                      {ann.publishedAt}
                    </time>
                  </div>

                  <div className="flex items-center gap-2">
                    {ann.unread ? (
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => prev.map((x) => (x.id === ann.id ? { ...x, unread: false } : x)))
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted"
                      >
                        <Check className="size-3.5 text-primary" aria-hidden="true" />
                        Mark read
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === ann.id
                              ? { ...x, acked: !x.acked, acks: x.acked ? x.acks - 1 : x.acks + 1, unread: false }
                              : x,
                          ),
                        )
                      }
                      className={cn(
                        'inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors',
                        ann.acked
                          ? 'border-primary/30 bg-secondary text-primary'
                          : 'border-border bg-card text-foreground hover:bg-muted',
                      )}
                    >
                      <ThumbsUp className="size-3.5" aria-hidden="true" />
                      {ann.acks}
                    </button>
                  </div>
                </div>
              </article>
            )
          })
        )}
      </section>

      <Dialog open={composerOpen} onOpenChange={setComposerOpen}>
        <DialogContent className="flex flex-col gap-0 overflow-hidden rounded-2xl p-0 ring-border sm:max-w-lg">
          <DialogHeader className="flex-row items-start gap-4 border-b border-border px-6 pt-6 pb-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <Megaphone className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <DialogTitle className="text-lg font-semibold tracking-tight">Publish announcement</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                Share a pinned or general update with your workspace.
              </DialogDescription>
            </div>
          </DialogHeader>

          <form onSubmit={handlePublish} className="flex flex-col gap-4 px-6 py-5">
            {error ? (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {error}
              </p>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="ann-title" className="text-xs font-semibold text-foreground">
                Headline
              </label>
              <input
                id="ann-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (error) setError('')
                }}
                placeholder="e.g. Q1 Town Hall & Roadmap Walkthrough"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ann-cat" className="text-xs font-semibold text-foreground">
                  Category
                </label>
                <Select value={newCategory} onValueChange={(v) => v && setNewCategory(v as AnnouncementCategory)}>
                  <SelectTrigger id="ann-cat" className="h-10! w-full bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {announcementCategories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ann-aud" className="text-xs font-semibold text-foreground">
                  Audience
                </label>
                <input id="ann-aud" value={audience} onChange={(e) => setAudience(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="ann-body" className="text-xs font-semibold text-foreground">
                Message
              </label>
              <textarea
                id="ann-body"
                rows={4}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value)
                  if (error) setError('')
                }}
                placeholder="Write the full announcement details…"
                className={`${inputClass} h-auto resize-none py-2 leading-relaxed`}
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
              <Checkbox checked={pinned} onCheckedChange={(c) => setPinned(Boolean(c))} />
              Pin this announcement to the top of the feed
            </label>

            <DialogFooter className="-mx-6 -mb-5 mt-2 rounded-b-2xl border-t border-border bg-muted/50 px-6 py-4">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) hover:bg-primary/90"
              >
                Publish
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ToastBanner message={message} onDismiss={dismiss} />
    </>
  )
}
