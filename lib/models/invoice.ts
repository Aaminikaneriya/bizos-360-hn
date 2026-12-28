import mongoose, { Schema, type HydratedDocument } from 'mongoose'

const InvoiceItemSchema = new Schema(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0.01 },
    unitPrice: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 0, min: 0, max: 50 },
  },
  { _id: true },
)

const InvoicePaymentSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0.01 },
    date: { type: String, required: true },
    method: {
      type: String,
      enum: ['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other'],
      default: 'Bank Transfer',
    },
    reference: { type: String, default: '', trim: true, maxlength: 100 },
    notes: { type: String, default: '', trim: true, maxlength: 500 },
    recordedById: { type: Schema.Types.ObjectId, ref: 'User' },
    recordedByName: { type: String, default: 'Team Member' },
    financeTransactionId: { type: Schema.Types.ObjectId, ref: 'FinanceTransaction' },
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
    paymentTerms: { type: String, default: 'Net 14', trim: true, maxlength: 40 },
    paidDate: { type: String, default: '' },
    status: {
      type: String,
      enum: ['draft', 'sent', 'pending', 'partially_paid', 'paid', 'overdue', 'cancelled'],
      default: 'draft',
    },
    currency: { type: String, enum: ['USD', 'EUR', 'GBP'], default: 'USD' },
    taxRate: { type: Number, default: 0, min: 0, max: 50 },
    taxAmount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    subtotal: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
    amountPaid: { type: Number, default: 0, min: 0 },
    balanceDue: { type: Number, default: 0, min: 0 },
    items: { type: [InvoiceItemSchema], default: [] },
    payments: { type: [InvoicePaymentSchema], default: [] },
    notes: { type: String, default: '' },
    events: { type: [PaymentEventSchema], default: [] },
    reminderSentAt: { type: String, default: '' },
    shareToken: { type: String, default: '', index: true, sparse: true },
  },
  { timestamps: true },
)

InvoiceSchema.index({ workspaceId: 1, number: 1 }, { unique: true })
InvoiceSchema.index({ workspaceId: 1, status: 1 })
InvoiceSchema.index({ workspaceId: 1, dueDate: 1 })

export type InvoiceDoc = HydratedDocument<{
  workspaceId: mongoose.Types.ObjectId
  number: string
  clientId?: mongoose.Types.ObjectId
  clientCompany: string
  clientContact: string
  clientEmail: string
  projectName: string
  issueDate: string
  dueDate: string
  paymentTerms: string
  paidDate: string
  status: 'draft' | 'sent' | 'pending' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled'
  currency: 'USD' | 'EUR' | 'GBP'
  taxRate: number
  taxAmount: number
  discountAmount: number
  subtotal: number
  total: number
  amountPaid: number
  balanceDue: number
  items: {
    _id: mongoose.Types.ObjectId
    description: string
    quantity: number
    unitPrice: number
    taxRate: number
  }[]
  payments: {
    _id: mongoose.Types.ObjectId
    amount: number
    date: string
    method: 'Bank Transfer' | 'Card' | 'ACH' | 'Wire' | 'Cash' | 'Other'
    reference: string
    notes: string
    recordedById?: mongoose.Types.ObjectId
    recordedByName: string
    financeTransactionId?: mongoose.Types.ObjectId
  }[]
  notes: string
  events: { _id: mongoose.Types.ObjectId; label: string; date: string; method: string }[]
  reminderSentAt: string
  shareToken: string
  createdAt: Date
  updatedAt: Date
}>

export const InvoiceModel = mongoose.models.Invoice || mongoose.model('Invoice', InvoiceSchema)
