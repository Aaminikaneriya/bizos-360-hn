import type mongoose from 'mongoose'
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationCategory,
  type NotificationPreferences,
  type NotificationPriority,
  type NotificationRecord,
  type PrimaryNotificationCategory,
} from '@/lib/notifications-data'
import { MembershipModel } from '@/lib/models/membership'
import { NotificationModel, type NotificationDoc } from '@/lib/models/notification'
import { UserModel } from '@/lib/models/user'
import { WorkspaceModel } from '@/lib/models/workspace'
import { sendTransactionalEmail } from './email'

export function normalizeCategoryKey(category: NotificationCategory): PrimaryNotificationCategory {
  if (category === 'team') return 'hr'
  if (category === 'client') return 'crm'
  return category
}

export function normalizePreferences(raw?: Partial<NotificationPreferences> | null): NotificationPreferences {
  return {
    emailEnabled: raw?.emailEnabled ?? DEFAULT_NOTIFICATION_PREFERENCES.emailEnabled,
    inAppEnabled: raw?.inAppEnabled ?? DEFAULT_NOTIFICATION_PREFERENCES.inAppEnabled,
    categories: {
      task: raw?.categories?.task ?? true,
      project: raw?.categories?.project ?? true,
      crm: raw?.categories?.crm ?? true,
      hr: raw?.categories?.hr ?? true,
      attendance: raw?.categories?.attendance ?? true,
      finance: raw?.categories?.finance ?? true,
      payroll: raw?.categories?.payroll ?? true,
      billing: raw?.categories?.billing ?? true,
      announcement: raw?.categories?.announcement ?? true,
      system: raw?.categories?.system ?? true,
    },
  }
}

export function serializeNotification(doc: Omit<NotificationDoc, 'createdAt' | 'updatedAt'> & { createdAt?: Date }): NotificationRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId ? doc.userId.toString() : undefined,
    title: doc.title,
    detail: doc.detail,
    href: doc.href || '/overview',
    category: doc.category as NotificationCategory,
    priority: doc.priority as NotificationPriority,
    eventType: doc.eventType || 'general',
    isActionItem: Boolean(doc.isActionItem),
    read: Boolean(doc.read),
    emailStatus: (doc.emailStatus || 'none') as NotificationRecord['emailStatus'],
    emailError: doc.emailError || undefined,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  }
}

export async function getWorkspaceUserIdsByRoles(
  workspaceId: mongoose.Types.ObjectId | string,
  roles: ('Owner' | 'Admin' | 'Manager' | 'Employee')[],
): Promise<mongoose.Types.ObjectId[]> {
  const members = await MembershipModel.find({
    workspaceId,
    role: { $in: roles },
    userId: { $ne: null },
    status: { $nin: ['Resigned', 'Inactive'] },
  })
    .select('userId')
    .lean()
  return Array.from(
    new Map(
      members
        .filter((m) => m.userId)
        .map((m) => [m.userId!.toString(), m.userId as mongoose.Types.ObjectId]),
    ).values(),
  )
}

export async function dispatchNotification({
  workspaceId,
  recipientUserIds,
  title,
  detail,
  href = '/overview',
  category = 'system',
  priority = 'normal',
  eventType = 'general',
  sendEmail = false,
  emailSubject,
  emailCtaLabel = 'Open in BizOS 360',
  dedupeKey = '',
  excludeUserId,
}: {
  workspaceId: mongoose.Types.ObjectId | string
  recipientUserIds: (mongoose.Types.ObjectId | string | null | undefined)[]
  title: string
  detail: string
  href?: string
  category?: NotificationCategory
  priority?: NotificationPriority
  eventType?: string
  sendEmail?: boolean
  emailSubject?: string
  emailCtaLabel?: string
  dedupeKey?: string
  excludeUserId?: mongoose.Types.ObjectId | string
}) {
  try {
    const excludeStr = excludeUserId ? String(excludeUserId) : ''
    const uniqueIds = Array.from(
      new Set(
        recipientUserIds
          .filter(Boolean)
          .map((id) => String(id))
          .filter((id) => id && id !== excludeStr),
      ),
    )
    if (!uniqueIds.length) return { created: 0, emailed: 0 }

    const [users, workspace] = await Promise.all([
      UserModel.find({ _id: { $in: uniqueIds }, status: 'active' })
        .select('name email notificationPreferences')
        .lean(),
      WorkspaceModel.findById(workspaceId).select('name notifications').lean(),
    ])

    const prefKey = normalizeCategoryKey(category)
    const wsNotif = workspace?.notifications as Record<string, boolean> | undefined

    let createdCount = 0
    let emailedCount = 0

    for (const user of users) {
      const prefs = normalizePreferences(
        (user as { notificationPreferences?: Partial<NotificationPreferences> }).notificationPreferences,
      )
      const catAllowed = prefs.categories[prefKey] !== false

      // Workspace-level gates for optional email categories
      let wsEmailAllowed = true
      if (wsNotif) {
        if (eventType === 'leave_requested' && wsNotif.leaveApprovals === false) wsEmailAllowed = false
        if (eventType === 'invoice_overdue' && wsNotif.overdueInvoices === false) wsEmailAllowed = false
      }

      let emailStatus: 'none' | 'sent' | 'failed' | 'skipped' = 'none'
      let emailError = ''

      if (sendEmail) {
        if (!prefs.emailEnabled || !catAllowed || !wsEmailAllowed) {
          emailStatus = 'skipped'
          emailError = 'Disabled by notification preferences'
        } else {
          const emailRes = await sendTransactionalEmail({
            to: user.email,
            subject: emailSubject || `[BizOS 360] ${title}`,
            eyebrow: workspace?.name || 'BizOS 360',
            heading: title,
            body: detail,
            ctaLabel: emailCtaLabel,
            ctaPath: href,
            workspaceId,
            userId: user._id,
            category: prefKey,
            eventType,
          })
          emailStatus = emailRes.sent ? 'sent' : emailRes.configured ? 'failed' : 'skipped'
          emailError = emailRes.sent ? '' : emailRes.message
          if (emailRes.sent) emailedCount += 1
        }
      }

      if (prefs.inAppEnabled && catAllowed) {
        try {
          await NotificationModel.create({
            workspaceId,
            userId: user._id,
            title,
            detail,
            href,
            category,
            priority,
            eventType,
            isActionItem: false,
            actionState: 'open',
            read: false,
            emailStatus,
            emailError,
            dedupeKey,
          })
          createdCount += 1
        } catch (err) {
          // Ignore duplicate dedupeKey race errors cleanly
          if (!(typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000)) {
            console.error('[Notification Create Error]', err)
          }
        }
      }
    }

    return { created: createdCount, emailed: emailedCount }
  } catch (err) {
    console.error('[Notification Dispatch Error]', err)
    return { created: 0, emailed: 0 }
  }
}
