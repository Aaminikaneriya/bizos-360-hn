import { cn } from '@/lib/utils'
import { formatCurrency, invoiceTotals, recentInvoices, type Invoice } from '@/lib/dashboard-data'
import { Panel, PanelLink } from './panel'

const segments = [
  { key: 'paid', label: 'Paid', bar: 'bg-primary', dot: 'bg-primary' },
  { key: 'pending', label: 'Pending', bar: 'bg-gold', dot: 'bg-gold' },
  { key: 'overdue', label: 'Overdue', bar: 'bg-destructive', dot: 'bg-destructive' },
] as const

const statusStyle: Record<Invoice['status'], string> = {
  Paid: 'text-primary',
  Pending: 'text-gold-foreground',
  Overdue: 'text-destructive',
}

export function InvoiceSummary({ className }: { className?: string }) {
  const total = invoiceTotals.paid + invoiceTotals.pending + invoiceTotals.overdue
  const collectionRate = Math.round((invoiceTotals.paid / total) * 100)

  return (
    <Panel
      id="invoices"
      title="Invoice payments"
      description="Quarter to date"
      action={<PanelLink href="/invoices">Open ledger</PanelLink>}
      className={className}
      delay={480}
    >
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-medium text-muted-foreground">Total billed</span>
          <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{formatCurrency(total)}</span>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-xs font-medium text-muted-foreground">Collection rate</span>
          <span className="font-mono text-lg font-semibold text-primary tabular-nums">{collectionRate}%</span>
        </div>
      </div>

      <div
        className="mt-4 flex h-2.5 gap-1 overflow-hidden rounded-full"
        role="img"
        aria-label={`Paid ${formatCurrency(invoiceTotals.paid)}, pending ${formatCurrency(invoiceTotals.pending)}, overdue ${formatCurrency(invoiceTotals.overdue)}`}
      >
        {segments.map((s) => (
          <div
            key={s.key}
            className={cn('h-full rounded-full', s.bar)}
            style={{ width: `${(invoiceTotals[s.key] / total) * 100}%` }}
          />
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2">
        {segments.map((s) => (
          <div key={s.key} className="flex flex-col gap-1 rounded-xl bg-background px-3 py-2.5">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn('size-1.5 rounded-full', s.dot)} aria-hidden="true" />
              {s.label}
            </dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              {formatCurrency(invoiceTotals[s.key], true)}
            </dd>
          </div>
        ))}
      </dl>

      <ul className="mt-4 flex flex-col">
        {recentInvoices.map((inv) => (
          <li key={inv.id} className="flex items-center gap-3 border-t border-border py-2.5 first:border-0">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-foreground">{inv.client}</span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {inv.number} · {inv.date}
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-sm font-semibold text-foreground tabular-nums">{formatCurrency(inv.amount)}</span>
              <span className={cn('text-[11px] font-semibold', statusStyle[inv.status])}>{inv.status}</span>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
