'use client'

import { CheckCircle2, X } from 'lucide-react'
import { useCallback, useState } from 'react'

export function useToast() {
  const [message, setMessage] = useState<string | null>(null)

  const notify = useCallback((text: string) => {
    setMessage(text)
    window.setTimeout(() => {
      setMessage((current) => (current === text ? null : current))
    }, 3200)
  }, [])

  const dismiss = useCallback(() => setMessage(null), [])

  return { message, notify, dismiss }
}

export function ToastBanner({ message, onDismiss }: { message: string | null; onDismiss: () => void }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      {message ? (
        <div className="reveal pointer-events-auto flex items-center gap-3 rounded-xl border border-border bg-card py-3 pr-2 pl-4 text-sm text-foreground shadow-(--shadow-lift)">
          <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{message}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
