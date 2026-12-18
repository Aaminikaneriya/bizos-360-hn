'use client'

import { CalendarPlus, Copy, Eye, Mail, MoreHorizontal, PencilLine, Tags, Trash2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { leadStatuses, type ClientStatus, type CrmClient } from '@/lib/crm-types'
import { StatusDot } from './status-badge'

export type ClientAction =
  | { kind: 'view' }
  | { kind: 'edit' }
  | { kind: 'log-contact' }
  | { kind: 'status'; status: ClientStatus }
  | { kind: 'copy-email' }
  | { kind: 'delete' }

export function ClientActionsMenu({
  client,
  canEdit,
  canDelete,
  onAction,
}: {
  client: CrmClient
  canEdit: boolean
  canDelete: boolean
  onAction: (action: ClientAction) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Actions for ${client.name}`}
        onClick={(e) => e.stopPropagation()}
        className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 data-popup-open:bg-muted data-popup-open:text-foreground"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 rounded-xl p-1.5" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate text-xs text-muted-foreground">{client.company}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => onAction({ kind: 'view' })}>
            <Eye aria-hidden="true" />
            View details
          </DropdownMenuItem>
          {canEdit ? (
            <>
              <DropdownMenuItem onClick={() => onAction({ kind: 'edit' })}>
                <PencilLine aria-hidden="true" />
                Edit client
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAction({ kind: 'log-contact' })}>
                <CalendarPlus aria-hidden="true" />
                Log contact today
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuGroup>

        {canEdit ? (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Tags aria-hidden="true" />
              Change status
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-44 rounded-xl p-1.5">
              <DropdownMenuRadioGroup
                value={client.status}
                onValueChange={(value) => onAction({ kind: 'status', status: value as ClientStatus })}
              >
                {leadStatuses.map((s) => (
                  <DropdownMenuRadioItem key={s} value={s}>
                    <StatusDot status={s} />
                    {s}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ) : null}

        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            onClick={() => {
              window.location.href = `mailto:${client.email}`
            }}
          >
            <Mail aria-hidden="true" />
            Send email
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onAction({ kind: 'copy-email' })}>
            <Copy aria-hidden="true" />
            Copy email
          </DropdownMenuItem>
        </DropdownMenuGroup>

        {canDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => onAction({ kind: 'delete' })}>
              <Trash2 aria-hidden="true" />
              Delete client
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
