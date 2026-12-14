import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const DealSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    title: { type: String, required: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client' },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    company: { type: String, required: true, trim: true },
    stage: { type: String, enum: ['Discovery', 'Proposal', 'Negotiation', 'Won', 'Lost'], default: 'Discovery' },
    value: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    probability: { type: Number, default: 50, min: 0, max: 100 },
    expectedCloseDate: { type: String, default: '' },
    ownerId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    ownerName: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true },
)

DealSchema.index({ workspaceId: 1, stage: 1 })

export type DealDoc = InferSchemaType<typeof DealSchema> & { _id: mongoose.Types.ObjectId }

export const DealModel = mongoose.models.Deal || mongoose.model('Deal', DealSchema)
