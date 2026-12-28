import mongoose, { Schema, type HydratedDocument } from 'mongoose'

const NotificationSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    ownerName: { type: String, default: '' },
    ownerInitials: { type: String, default: 'AO' },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    detail: { type: String, required: true, trim: true, maxlength: 1000 },
    href: { type: String, default: '/overview', trim: true },
    category: {
      type: String,
      enum: ['task', 'project', 'crm', 'hr', 'attendance', 'finance', 'payroll', 'billing', 'announcement', 'system', 'team', 'client'],
      default: 'project',
      index: true,
    },
    priority: {
      type: String,
      enum: ['critical', 'high', 'normal', 'low'],
      default: 'normal',
      index: true,
    },
    eventType: { type: String, default: 'general', trim: true, maxlength: 80 },
    isActionItem: { type: Boolean, default: true },
    actionState: { type: String, enum: ['open', 'snoozed', 'resolved'], default: 'open' },
    cta: { type: String, default: 'Review' },
    dueLabel: { type: String, default: 'Today' },
    dueDate: { type: String, default: '' },
    impact: { type: String, default: '' },
    read: { type: Boolean, default: false, index: true },
    emailStatus: { type: String, enum: ['none', 'sent', 'failed', 'skipped'], default: 'none' },
    emailError: { type: String, default: '' },
    dedupeKey: { type: String, default: '' },
  },
  { timestamps: true },
)

NotificationSchema.index({ workspaceId: 1, isActionItem: 1, actionState: 1 })
NotificationSchema.index({ workspaceId: 1, userId: 1, createdAt: -1 })
NotificationSchema.index({ workspaceId: 1, userId: 1, read: 1 })
NotificationSchema.index(
  { workspaceId: 1, userId: 1, dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dedupeKey: { $gt: '' } },
    name: 'uniq_notification_dedupe',
  },
)

export type NotificationDoc = HydratedDocument<{
  workspaceId: mongoose.Types.ObjectId
  userId?: mongoose.Types.ObjectId
  ownerId?: mongoose.Types.ObjectId
  ownerName: string
  ownerInitials: string
  title: string
  detail: string
  href: string
  category: 'task' | 'project' | 'crm' | 'hr' | 'attendance' | 'finance' | 'payroll' | 'billing' | 'announcement' | 'system' | 'team' | 'client'
  priority: 'critical' | 'high' | 'normal' | 'low'
  eventType: string
  isActionItem: boolean
  actionState: 'open' | 'snoozed' | 'resolved'
  cta: string
  dueLabel: string
  dueDate: string
  impact: string
  read: boolean
  emailStatus: 'none' | 'sent' | 'failed' | 'skipped'
  emailError: string
  dedupeKey: string
  createdAt: Date
  updatedAt: Date
}>

export const NotificationModel =
  mongoose.models.Notification || mongoose.model('Notification', NotificationSchema)
