import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const WorkspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['active', 'trial', 'suspended'], default: 'active', index: true },
    region: { type: String, default: '' },
    legalName: { type: String, default: '' },
    taxId: { type: String, default: '' },
    billingEmail: { type: String, default: '' },
    address: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    defaultInviteRole: { type: String, enum: ['Admin', 'Manager', 'Employee'], default: 'Employee' },
    locale: {
      currency: { type: String, default: 'USD' },
      language: { type: String, default: 'en-US' },
      timezone: { type: String, default: 'Europe/London' },
      dateFormat: { type: String, default: 'MMM D, YYYY' },
      weekStart: { type: String, default: 'Monday' },
    },
    appearance: {
      density: { type: String, enum: ['comfortable', 'compact'], default: 'comfortable' },
      showBadges: { type: Boolean, default: true },
      subtleMotion: { type: Boolean, default: true },
    },
    notifications: {
      overdueInvoices: { type: Boolean, default: true },
      riskMilestones: { type: Boolean, default: true },
      leaveApprovals: { type: Boolean, default: true },
      clientRenewals: { type: Boolean, default: true },
      weeklyDigest: { type: Boolean, default: false },
    },
  },
  { timestamps: true },
)

export type WorkspaceDoc = InferSchemaType<typeof WorkspaceSchema> & { _id: mongoose.Types.ObjectId }

export const WorkspaceModel = mongoose.models.Workspace || mongoose.model('Workspace', WorkspaceSchema)
