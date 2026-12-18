import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const FollowUpSchema = new Schema(
  {
    date: { type: String, required: true },
    channel: { type: String, enum: ['Call', 'Email', 'Meeting'], default: 'Call' },
    outcome: { type: String, required: true },
    done: { type: Boolean, default: false },
  },
  { _id: true },
)

const InternalNoteSchema = new Schema(
  {
    author: { type: String, required: true },
    date: { type: String, required: true },
    body: { type: String, required: true },
  },
  { _id: true },
)

const ClientSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    code: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    address: { type: String, default: '' },
    type: { type: String, enum: ['Enterprise', 'SMB', 'Startup', 'Agency', 'Individual'], default: 'SMB' },
    status: { type: String, enum: ['New', 'Contacted', 'Interested', 'Converted', 'Active', 'Lost'], default: 'New' },
    managerId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    managerName: { type: String, default: '' },
    managerInitials: { type: String, default: '' },
    industry: { type: String, default: '' },
    website: { type: String, default: '' },
    employees: { type: String, default: '' },
    annualValue: { type: Number, default: 0, min: 0 },
    lastContact: { type: String, required: true },
    followUpDue: { type: String },
    notes: { type: String, default: '' },
    followUps: { type: [FollowUpSchema], default: [] },
    internalNotes: { type: [InternalNoteSchema], default: [] },
  },
  { timestamps: true },
)

ClientSchema.index({ workspaceId: 1, code: 1 }, { unique: true })
ClientSchema.index({ workspaceId: 1, email: 1 })
ClientSchema.index({ workspaceId: 1, status: 1 })
ClientSchema.index({ workspaceId: 1, company: 1 })
ClientSchema.index({ workspaceId: 1, followUpDue: 1 })

export type ClientDoc = InferSchemaType<typeof ClientSchema> & { _id: mongoose.Types.ObjectId }

export const ClientModel = mongoose.models.Client || mongoose.model('Client', ClientSchema)
