import mongoose, { Schema, type InferSchemaType } from 'mongoose'

export const WORKSPACE_ROLES = ['Owner', 'Admin', 'Manager', 'Employee'] as const
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number]

const MembershipSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    role: { type: String, enum: WORKSPACE_ROLES, default: 'Employee', required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    initials: { type: String, required: true, trim: true },
    jobTitle: { type: String, default: 'Team Member', trim: true },
    department: { type: String, default: 'Operations', trim: true },
    phone: { type: String, default: '' },
    location: { type: String, default: 'Remote' },
    timezone: { type: String, default: 'UTC' },
    status: {
      type: String,
      enum: ['Active', 'Remote', 'On Leave', 'Invited', 'Inactive', 'Resigned'],
      default: 'Active',
    },
    hrAccess: { type: Boolean, default: false },
    capacityHours: { type: Number, default: 40, min: 1, max: 80 },
    allocatedHours: { type: Number, default: 24, min: 0, max: 80 },
    billableRate: { type: Number, default: 150, min: 0 },
    skills: { type: [String], default: [] },
    inviteToken: { type: String, select: false },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

MembershipSchema.index({ workspaceId: 1, email: 1 }, { unique: true })
MembershipSchema.index({ workspaceId: 1, userId: 1 }, { sparse: true })

export type MembershipDoc = InferSchemaType<typeof MembershipSchema> & { _id: mongoose.Types.ObjectId }

export const MembershipModel = mongoose.models.Membership || mongoose.model('Membership', MembershipSchema)
