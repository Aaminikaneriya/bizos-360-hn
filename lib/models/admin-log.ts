import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const AdminLogSchema = new Schema(
  {
    actor: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    target: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Auth', 'User', 'Workspace', 'Plan', 'Subscription', 'Settings'],
      required: true,
      index: true,
    },
    ipAddress: { type: String, default: '0.0.0.0' },
  },
  { timestamps: true },
)

AdminLogSchema.index({ createdAt: -1 })

export type AdminLogDoc = InferSchemaType<typeof AdminLogSchema> & { _id: mongoose.Types.ObjectId }

export const AdminLogModel = mongoose.models.AdminLog || mongoose.model('AdminLog', AdminLogSchema)
