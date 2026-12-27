import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const UploadSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    uploadedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
)

UploadSchema.index({ workspaceId: 1, filename: 1 }, { unique: true })

export type UploadDoc = InferSchemaType<typeof UploadSchema> & { _id: mongoose.Types.ObjectId }

export const UploadModel = mongoose.models.Upload || mongoose.model('Upload', UploadSchema)
