import mongoose, { Schema, type HydratedDocument } from 'mongoose'

const HolidaySchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    region: { type: String, default: 'Global', trim: true, maxlength: 80 },
    type: { type: String, enum: ['Public', 'Company', 'Optional'], default: 'Public' },
    createdById: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

HolidaySchema.index({ workspaceId: 1, date: 1, name: 1 }, { unique: true })

export type HolidayDoc = HydratedDocument<{
  workspaceId: mongoose.Types.ObjectId
  name: string
  date: string
  region: string
  type: 'Public' | 'Company' | 'Optional'
  createdById?: mongoose.Types.ObjectId
  createdAt: Date
  updatedAt: Date
}>

export const HolidayModel = mongoose.models.Holiday || mongoose.model('Holiday', HolidaySchema)
