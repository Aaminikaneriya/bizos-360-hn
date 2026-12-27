import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const PlatformPlanSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, default: '' },
    monthlyPriceUsd: { type: Number, required: true, min: 0 },
    yearlyPriceUsd: { type: Number, required: true, min: 0 },
    maxSeats: { type: Number, required: true, min: 1 },
    storageGb: { type: Number, default: 10, min: 1 },
    active: { type: Boolean, default: true },
    highlighted: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    features: { type: [String], default: [] },
    modules: {
      crm: { type: Boolean, default: true },
      projects: { type: Boolean, default: true },
      tasks: { type: Boolean, default: true },
      team: { type: Boolean, default: true },
      invoices: { type: Boolean, default: false },
      attendance: { type: Boolean, default: false },
      reports: { type: Boolean, default: false },
      announcements: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
)

export type PlatformPlanDoc = InferSchemaType<typeof PlatformPlanSchema> & { _id: mongoose.Types.ObjectId }

export const PlatformPlanModel =
  mongoose.models.PlatformPlan || mongoose.model('PlatformPlan', PlatformPlanSchema)
