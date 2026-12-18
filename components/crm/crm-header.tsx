import { Download, Plus, UserPlus } from 'lucide-react'

export type CrmTab = 'clients' | 'leads' | 'deals'

type CrmHeaderProps = {
  activeTab: CrmTab
  canCreate: boolean
  onAdd: () => void
  onExport?: () => void
  exportCount: number
}

export function CrmHeader({ activeTab, canCreate, onAdd, onExport, exportCount }: CrmHeaderProps) {
  const ctaLabel =
    activeTab === 'leads' ? 'Add New Lead' : activeTab === 'deals' ? 'Add New Deal' : 'Add New Client'

  return (
    <section className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-2">
        <p className="font-mono text-[11px] tracking-[0.14em] text-gold-foreground uppercase">Relationships</p>
        <h2 className="text-[28px] leading-tight font-semibold tracking-tight text-balance text-foreground md:text-[32px]">
          Clients &amp; CRM
        </h2>
        <p className="max-w-xl text-[15px] leading-relaxed text-pretty text-muted-foreground">
          Manage your clients, leads and business relationships.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {activeTab === 'clients' && onExport ? (
          <button
            type="button"
            onClick={onExport}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-(--shadow-card) transition-all hover:border-primary/30 hover:bg-secondary/50 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Download className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Export
            <span className="sr-only">{` ${exportCount} clients as CSV`}</span>
          </button>
        ) : null}
        {canCreate ? (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-lift) transition-all hover:-translate-y-px hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {activeTab === 'clients' ? (
              <UserPlus className="size-4" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            )}
            {ctaLabel}
          </button>
        ) : null}
      </div>
    </section>
  )
}
