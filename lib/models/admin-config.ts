import mongoose, { Schema, type HydratedDocument, type InferSchemaType } from 'mongoose'

const AdminSessionSchema = new Schema(
  {
    sessionId: { type: String, required: true },
    device: { type: String, default: 'Browser session' },
    location: { type: String, default: 'Remote' },
    ipAddress: { type: String, default: '0.0.0.0' },
    lastSeenAt: { type: Date, default: Date.now },
    revoked: { type: Boolean, default: false },
  },
  { _id: false },
)

const AdminConfigSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'singleton' },
    ownerName: { type: String, default: 'BizOS 360 Owner' },
    ownerEmail: { type: String, default: 'owner@bizos360.com', lowercase: true, trim: true },
    timezone: { type: String, default: 'UTC+05:30' },
    passwordHash: { type: String, select: false, default: '' },
    enforceMfa: { type: Boolean, default: true },
    strictCookieOrigin: { type: Boolean, default: true },
    logAdminSignins: { type: Boolean, default: true },
    allowSignups: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    trialDays: { type: Number, default: 14 },
    supportEmail: { type: String, default: 'support@bizos360.com', lowercase: true, trim: true },
    sessions: { type: [AdminSessionSchema], default: [] },
  },
  { timestamps: true },
)

export type AdminConfigDoc = HydratedDocument<InferSchemaType<typeof AdminConfigSchema>>

export const AdminConfigModel =
  mongoose.models.AdminConfig || mongoose.model('AdminConfig', AdminConfigSchema)
