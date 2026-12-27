import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const PayrollRecordSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: 'Membership', required: true, index: true },
    payslipNumber: { type: String, required: true, trim: true },
    employeeName: { type: String, required: true, trim: true },
    employeeEmail: { type: String, required: true, lowercase: true, trim: true },
    employeeInitials: { type: String, default: 'TM', trim: true },
    department: { type: String, default: 'Operations', trim: true },
    jobTitle: { type: String, default: 'Team Member', trim: true },
    periodType: { type: String, enum: ['monthly', 'weekly'], required: true, index: true },
    periodLabel: { type: String, required: true, trim: true },
    periodStart: { type: String, required: true, index: true }, // YYYY-MM-DD
    periodEnd: { type: String, required: true }, // YYYY-MM-DD
    currency: { type: String, enum: ['USD', 'EUR', 'GBP'], default: 'USD' },
    basicSalary: { type: Number, required: true, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    bonuses: { type: Number, default: 0, min: 0 },
    incentives: { type: Number, default: 0, min: 0 },
    grossSalary: { type: Number, required: true, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    taxRatePct: { type: Number, default: 0, min: 0, max: 60 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalDeductions: { type: Number, default: 0, min: 0 },
    netSalary: { type: Number, required: true, min: 0 },
    approvalStatus: {
      type: String,
      enum: ['draft', 'approved'],
      default: 'draft',
      index: true,
    },
    approvedById: { type: Schema.Types.ObjectId, ref: 'User' },
    approvedByName: { type: String, default: '' },
    approvedAt: { type: String, default: '' },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed'],
      default: 'pending',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['Bank Transfer', 'Card', 'ACH', 'Wire', 'Cash', 'Other'],
      default: 'Bank Transfer',
    },
    paidDate: { type: String, default: '' },
    paymentReference: { type: String, default: '', trim: true, maxlength: 80 },
    failureReason: { type: String, default: '', trim: true, maxlength: 300 },
    financeTransactionId: { type: Schema.Types.ObjectId, ref: 'FinanceTransaction' },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    createdById: { type: Schema.Types.ObjectId, ref: 'User' },
    createdByName: { type: String, default: 'Admin' },
  },
  { timestamps: true },
)

PayrollRecordSchema.index({ workspaceId: 1, payslipNumber: 1 }, { unique: true })
PayrollRecordSchema.index({ workspaceId: 1, periodStart: -1 })
PayrollRecordSchema.index({ workspaceId: 1, membershipId: 1, periodStart: -1 })

export type PayrollRecordDoc = InferSchemaType<typeof PayrollRecordSchema> & {
  _id: mongoose.Types.ObjectId
}

export const PayrollRecordModel =
  mongoose.models.PayrollRecord || mongoose.model('PayrollRecord', PayrollRecordSchema)
