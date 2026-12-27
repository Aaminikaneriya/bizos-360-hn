import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const PaymentItemSchema = new Schema(
  {
    description: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const PlatformPaymentSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    workspaceName: { type: String, required: true, trim: true },
    reference: { type: String, required: true, trim: true, index: true },
    customerEmail: { type: String, required: true, lowercase: true, trim: true },
    planName: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['USD', 'EUR', 'GBP'], default: 'USD' },
    status: { type: String, enum: ['succeeded', 'pending', 'failed'], default: 'pending', index: true },
    method: { type: String, default: 'Stripe Checkout' },
    paidAt: { type: String, required: true },
    invoiceNumber: { type: String, default: '' },
    invoiceItems: { type: [PaymentItemSchema], default: [] },
    stripeEventId: { type: String, default: '' },
  },
  { timestamps: true },
)

export type PlatformPaymentDoc = InferSchemaType<typeof PlatformPaymentSchema> & { _id: mongoose.Types.ObjectId }

export const PlatformPaymentModel =
  mongoose.models.PlatformPayment || mongoose.model('PlatformPayment', PlatformPaymentSchema)
