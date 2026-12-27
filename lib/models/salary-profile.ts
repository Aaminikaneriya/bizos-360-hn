import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const SalaryProfileSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: 'Membership', required: true, index: true },
    payFrequency: { type: String, enum: ['monthly', 'weekly'], default: 'monthly', required: true },
    currency: { type: String, enum: ['USD', 'EUR', 'GBP'], default: 'USD' },
    basicSalary: { type: Number, required: true, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    defaultDeductions: { type: Number, default: 0, min: 0 },
    taxRatePct: { type: Number, default: 0, min: 0, max: 60 },
    paymentMethod: {
      type: String,
      enum: ['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other'],
      default: 'Bank Transfer',
    },
    bankAccountLast4: { type: String, default: '', trim: true, maxlength: 4 },
    effectiveDate: { type: String, default: '' },
    notes: { type: String, default: '', trim: true, maxlength: 600 },
    updatedById: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

SalaryProfileSchema.index({ workspaceId: 1, membershipId: 1 }, { unique: true })

export type SalaryProfileDoc = InferSchemaType<typeof SalaryProfileSchema> & {
  _id: mongoose.Types.ObjectId
}

export const SalaryProfileModel =
  mongoose.models.SalaryProfile || mongoose.model('SalaryProfile', SalaryProfileSchema)
