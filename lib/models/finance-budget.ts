import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const FinanceBudgetSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    period: { type: String, enum: ['monthly', 'quarterly', 'yearly'], default: 'monthly', required: true },
    year: { type: Number, required: true, min: 2020, max: 2100 },
    month: { type: Number, min: 1, max: 12, default: null },
    quarter: { type: Number, min: 1, max: 4, default: null },
    amountLimit: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['USD', 'EUR', 'GBP'], default: 'USD' },
    notes: { type: String, default: '', trim: true, maxlength: 600 },
    createdById: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

FinanceBudgetSchema.index({ workspaceId: 1, year: 1, category: 1 })

export type FinanceBudgetDoc = InferSchemaType<typeof FinanceBudgetSchema> & {
  _id: mongoose.Types.ObjectId
}

export const FinanceBudgetModel =
  mongoose.models.FinanceBudget || mongoose.model('FinanceBudget', FinanceBudgetSchema)
