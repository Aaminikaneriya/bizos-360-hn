import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const SupportTicketSchema = new Schema(
  {
    ticketNumber: { type: String, required: true, unique: true, trim: true },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', index: true },
    workspaceName: { type: String, required: true, trim: true },
    requesterName: { type: String, required: true, trim: true },
    requesterEmail: { type: String, required: true, lowercase: true, trim: true },
    category: {
      type: String,
      enum: ['Billing', 'Access & Auth', 'Technical', 'Data & Export'],
      default: 'Technical',
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Urgent'],
      default: 'Medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Waiting on Customer', 'Resolved', 'Closed'],
      default: 'Open',
      index: true,
    },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  { timestamps: true },
)

export type SupportTicketDoc = InferSchemaType<typeof SupportTicketSchema> & { _id: mongoose.Types.ObjectId }

export const SupportTicketModel =
  mongoose.models.SupportTicket || mongoose.model('SupportTicket', SupportTicketSchema)
