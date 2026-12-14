import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const LeadSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    source: { type: String, default: 'Inbound Website' },
    status: { type: String, enum: ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'], default: 'New' },
    estimatedValue: { type: Number, default: 0, min: 0 },
    ownerId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    ownerName: { type: String, default: '' },
    followUpDue: { type: String, default: '' },
    notes: { type: String, default: '' },
    convertedClientId: { type: Schema.Types.ObjectId, ref: 'Client' },
  },
  { timestamps: true },
)

LeadSchema.index({ workspaceId: 1, status: 1 })

export type LeadDoc = InferSchemaType<typeof LeadSchema> & { _id: mongoose.Types.ObjectId }

export const LeadModel = mongoose.models.Lead || mongoose.model('Lead', LeadSchema)
