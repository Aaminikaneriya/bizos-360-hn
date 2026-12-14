import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const NotificationSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    ownerName: { type: String, default: '' },
    ownerInitials: { type: String, default: 'AO' },
    title: { type: String, required: true, trim: true },
    detail: { type: String, required: true, trim: true },
    href: { type: String, default: '/overview' },
    category: { type: String, enum: ['finance', 'project', 'team', 'client'], default: 'project' },
    priority: { type: String, enum: ['critical', 'high', 'normal'], default: 'normal' },
    isActionItem: { type: Boolean, default: true },
    actionState: { type: String, enum: ['open', 'snoozed', 'resolved'], default: 'open' },
    cta: { type: String, default: 'Review' },
    dueLabel: { type: String, default: 'Today' },
    dueDate: { type: String, default: '' },
    impact: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
)

NotificationSchema.index({ workspaceId: 1, isActionItem: 1, actionState: 1 })

export type NotificationDoc = InferSchemaType<typeof NotificationSchema> & { _id: mongoose.Types.ObjectId }

export const NotificationModel = mongoose.models.Notification || mongoose.model('Notification', NotificationSchema)
