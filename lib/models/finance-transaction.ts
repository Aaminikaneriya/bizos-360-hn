import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const FinanceTransactionSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    type: { type: String, enum: ['income', 'expense'], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, required: true, trim: true, maxlength: 80, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['USD', 'EUR', 'GBP'], default: 'USD' },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    status: { type: String, enum: ['completed', 'pending', 'cancelled'], default: 'completed', index: true },
    paymentMethod: {
      type: String,
      enum: ['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other'],
      default: 'Bank Transfer',
    },
    vendorOrClient: { type: String, default: '', trim: true, maxlength: 140 },
    reference: { type: String, default: '', trim: true, maxlength: 80 },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    projectName: { type: String, default: '', trim: true, maxlength: 140 },
    notes: { type: String, default: '', trim: true, maxlength: 1500 },
    createdById: { type: Schema.Types.ObjectId, ref: 'User' },
    createdByName: { type: String, default: 'Team Member' },
  },
  { timestamps: true },
)

FinanceTransactionSchema.index({ workspaceId: 1, date: -1 })
FinanceTransactionSchema.index({ workspaceId: 1, type: 1, category: 1 })

export type FinanceTransactionDoc = InferSchemaType<typeof FinanceTransactionSchema> & {
  _id: mongoose.Types.ObjectId
}

export const FinanceTransactionModel =
  mongoose.models.FinanceTransaction ||
  mongoose.model('FinanceTransaction', FinanceTransactionSchema)
