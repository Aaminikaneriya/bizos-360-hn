import mongoose, { Schema, type HydratedDocument } from 'mongoose'

const EmailLogSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    to: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, default: 'system', trim: true, maxlength: 60 },
    eventType: { type: String, default: 'general', trim: true, maxlength: 80 },
    status: { type: String, enum: ['sent', 'failed', 'skipped'], required: true, index: true },
    providerMessageId: { type: String, default: '' },
    error: { type: String, default: '', maxlength: 800 },
  },
  { timestamps: true },
)

EmailLogSchema.index({ workspaceId: 1, createdAt: -1 })

export type EmailLogDoc = HydratedDocument<{
  workspaceId?: mongoose.Types.ObjectId
  userId?: mongoose.Types.ObjectId
  to: string
  subject: string
  category: string
  eventType: string
  status: 'sent' | 'failed' | 'skipped'
  providerMessageId: string
  error: string
  createdAt: Date
  updatedAt: Date
}>

export const EmailLogModel = mongoose.models.EmailLog || mongoose.model('EmailLog', EmailLogSchema)
