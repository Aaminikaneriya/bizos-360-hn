import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const InvoiceItemSchema = new Schema(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: true },
)

const PaymentEventSchema = new Schema(
  {
    label: { type: String, required: true },
    date: { type: String, required: true },
    method: { type: String, default: '' },
  },
  { _id: true },
)

const InvoiceSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    number: { type: String, required: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client' },
    clientCompany: { type: String, required: true, trim: true },
    clientContact: { type: String, default: '' },
    clientEmail: { type: String, required: true, lowercase: true, trim: true },
    projectName: { type: String, default: 'General Retainer' },
    issueDate: { type: String, required: true },
    dueDate: { type: String, required: true },
    paidDate: { type: String, default: '' },
    status: { type: String, enum: ['paid', 'pending', 'overdue', 'draft'], default: 'pending' },
    currency: { type: String, enum: ['USD', 'EUR', 'GBP'], default: 'USD' },
    taxRate: { type: Number, default: 0, min: 0, max: 50 },
    discountAmount: { type: Number, default: 0, min: 0 },
    subtotal: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
    items: { type: [InvoiceItemSchema], default: [] },
    notes: { type: String, default: '' },
    events: { type: [PaymentEventSchema], default: [] },
    reminderSentAt: { type: String, default: '' },
  },
  { timestamps: true },
)

InvoiceSchema.index({ workspaceId: 1, number: 1 }, { unique: true })
InvoiceSchema.index({ workspaceId: 1, status: 1 })

export type InvoiceDoc = InferSchemaType<typeof InvoiceSchema> & { _id: mongoose.Types.ObjectId }

export const InvoiceModel = mongoose.models.Invoice || mongoose.model('Invoice', InvoiceSchema)
