import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const ContactInquirySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true },
    company: { type: String, default: '', trim: true, maxlength: 140 },
    teamSize: { type: String, default: '1-10', trim: true, maxlength: 40 },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    sourcePage: { type: String, default: '/', trim: true },
    status: {
      type: String,
      enum: ['New', 'Reviewed', 'Replied', 'Archived'],
      default: 'New',
      index: true,
    },
  },
  { timestamps: true },
)

export type ContactInquiryDoc = InferSchemaType<typeof ContactInquirySchema> & { _id: mongoose.Types.ObjectId }

export const ContactInquiryModel =
  mongoose.models.ContactInquiry || mongoose.model('ContactInquiry', ContactInquirySchema)
