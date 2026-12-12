import { FolderKanban, Plus } from 'lucide-react'
import { formatCompactCurrency, type Project } from '@/lib/projects-data'

export function ProjectsHeader({ projects, onCreate }: { projects: Project[]; onCreate: () => void }) {
  const live = projects.filter((p) => p.status === 'active' || p.status === 'planning')
  const pipeline = live.reduce((sum, p) => sum + p.budget, 0)
  const clientCount = new Set(live.map((p) => p.clientId)).size

  return (
    <div className="reveal flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="flex flex-col gap-2">
        <p className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <FolderKanban className="size-4 text-gold" aria-hidden="true" />
          Delivery portfolio
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-balance text-foreground md:text-[28px]">Projects</h2>
        <p className="max-w-xl text-sm leading-relaxed text-pretty text-muted-foreground">
          {`Track scope, budgets and delivery across every client engagement. ${live.length} live projects for ${clientCount} clients, worth ${formatCompactCurrency(pipeline)} in contracted budget.`}
        </p>
      </div>
      <button
        type="button"
        onClick={onCreate}
        className="inline-flex h-10 items-center gap-2 self-start rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-(--shadow-card) transition-all hover:-translate-y-px hover:shadow-(--shadow-lift) focus-visible:outline-2 focus-visible:outline-offset-2 md:self-auto"
      >
        <Plus className="size-4" aria-hidden="true" />
        New project
      </button>
    </div>
  )
}
