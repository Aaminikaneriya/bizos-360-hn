import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const ActivityLogSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorName: { type: String, required: true },
    actorInitials: { type: String, default: 'SY' },
    action: { type: String, required: true },
    target: { type: String, required: true },
    type: {
      type: String,
      enum: ['payment', 'task', 'client', 'project', 'comment', 'leave', 'team', 'billing', 'security', 'announcement'],
      default: 'task',
    },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
)

ActivityLogSchema.index({ workspaceId: 1, createdAt: -1 })

export type ActivityLogDoc = InferSchemaType<typeof ActivityLogSchema> & { _id: mongoose.Types.ObjectId }

export const ActivityLogModel = mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema)
