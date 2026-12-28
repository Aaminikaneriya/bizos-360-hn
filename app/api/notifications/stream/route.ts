import { NotificationModel, type NotificationDoc } from '@/lib/models/notification'
import { handleApiError } from '@/lib/server/api-response'
import { requireAuth } from '@/lib/server/auth'
import { serializeNotification } from '@/lib/server/notifications'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const ctx = await requireAuth()
    const workspaceId = ctx.workspace._id
    const userId = ctx.user._id
    const encoder = new TextEncoder()

    let closed = false
    let intervalId: ReturnType<typeof setInterval> | null = null
    let lastChecked = new Date()

    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          if (closed) return
          try {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
          } catch {
            closed = true
          }
        }

        // Send initial unread count immediately upon connect
        try {
          const unreadCount = await NotificationModel.countDocuments({
            workspaceId,
            read: false,
            $or: [{ userId }, { userId: { $exists: false } }, { userId: null }],
          })
          send('connected', { unreadCount, ts: lastChecked.toISOString() })
        } catch {
          send('connected', { unreadCount: 0, ts: lastChecked.toISOString() })
        }

        // Poll MongoDB cleanly inside serverless-compatible SSE loop (5s cadence, stops on client disconnect)
        const maxDurationMs = 50_000
        const startedAt = Date.now()

        intervalId = setInterval(async () => {
          if (closed || request.signal.aborted || Date.now() - startedAt > maxDurationMs) {
            if (intervalId) clearInterval(intervalId)
            closed = true
            try {
              controller.close()
            } catch {
              // ignore already closed
            }
            return
          }

          try {
            const checkFrom = lastChecked
            lastChecked = new Date()
            const [fresh, unreadCount] = await Promise.all([
              NotificationModel.find({
                workspaceId,
                createdAt: { $gt: checkFrom },
                $or: [{ userId }, { userId: { $exists: false } }, { userId: null }],
              })
                .sort({ createdAt: -1 })
                .limit(10)
                .lean() as unknown as Promise<NotificationDoc[]>,
              NotificationModel.countDocuments({
                workspaceId,
                read: false,
                $or: [{ userId }, { userId: { $exists: false } }, { userId: null }],
              }),
            ])

            if (fresh.length > 0) {
              send('notifications', {
                items: fresh.map((n) => serializeNotification(n)),
                unreadCount,
              })
            } else {
              send('heartbeat', { unreadCount, ts: lastChecked.toISOString() })
            }
          } catch {
            send('heartbeat', { ts: new Date().toISOString() })
          }
        }, 5_000)

        request.signal.addEventListener('abort', () => {
          closed = true
          if (intervalId) clearInterval(intervalId)
          try {
            controller.close()
          } catch {
            // ignore
          }
        })
      },
      cancel() {
        closed = true
        if (intervalId) clearInterval(intervalId)
      },
    })

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
