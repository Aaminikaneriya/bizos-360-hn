import { cn } from '@/lib/utils'
import { projects, type Project } from '@/lib/dashboard-data'
import { Panel, PanelLink } from './panel'

const statusStyle: Record<Project['status'], string> = {
  'On track': 'bg-secondary text-primary',
  'At risk': 'bg-gold-soft text-gold-foreground',
  Ahead: 'bg-primary text-primary-foreground',
}

function AvatarStack({ initials }: { initials: string[] }) {
  return (
    <div className="flex -space-x-2">
      {initials.slice(0, 3).map((i) => (
        <span
          key={i}
          className="flex size-7 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold text-foreground"
        >
          {i}
        </span>
      ))}
      {initials.length > 3 ? (
        <span className="flex size-7 items-center justify-center rounded-full border-2 border-card bg-secondary text-[10px] font-semibold text-primary">
          +{initials.length - 3}
        </span>
      ) : null}
    </div>
  )
}

export function ProjectProgress({ className }: { className?: string }) {
  const avg = Math.round(projects.reduce((s, p) => s + p.progress, 0) / projects.length)

  return (
    <Panel
      id="projects"
      title="Project progress"
      description={`${projects.length} priority projects · ${avg}% average completion`}
      action={<PanelLink href="/projects">All projects</PanelLink>}
      className={className}
      delay={400}
      bodyClassName="px-0 pb-2"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <caption className="sr-only">Priority project progress</caption>
          <thead>
            <tr className="border-y border-border bg-background/60 text-left font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
              <th scope="col" className="px-5 py-2.5 font-medium">Project</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Progress</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Team</th>
              <th scope="col" className="px-5 py-2.5 text-right font-medium">Due</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-b border-border transition-colors last:border-0 hover:bg-background/70">
                <td className="px-5 py-3.5">
                  <p className="font-semibold text-foreground">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.client}</p>
                </td>
                <td className="px-3 py-3.5">
                  <div className="flex items-center gap-3">
                    <div
                      className="h-1.5 w-28 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-valuenow={p.progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${p.name} progress`}
                    >
                      <div
                        className={cn('h-full rounded-full', p.status === 'At risk' ? 'bg-gold' : 'bg-primary')}
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-medium text-foreground tabular-nums">{p.progress}%</span>
                  </div>
                </td>
                <td className="px-3 py-3.5">
                  <span className={cn('inline-flex rounded-md px-2 py-0.5 text-xs font-semibold', statusStyle[p.status])}>
                    {p.status}
                  </span>
                </td>
                <td className="px-3 py-3.5">
                  <AvatarStack initials={p.team} />
                </td>
                <td className="px-5 py-3.5 text-right font-mono text-xs text-muted-foreground tabular-nums">{p.due}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
