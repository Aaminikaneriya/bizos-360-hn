import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const AnnouncementSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    category: { type: String, enum: ['Company', 'Operations', 'Policy', 'Client Win'], default: 'Company' },
    authorId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    authorName: { type: String, required: true },
    authorInitials: { type: String, default: 'AO' },
    audience: { type: String, default: 'All team' },
    targetMemberIds: { type: [Schema.Types.ObjectId], ref: 'Membership', default: [] },
    pinned: { type: Boolean, default: false },
    readByUserIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    ackedByUserIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
  },
  { timestamps: true },
)

AnnouncementSchema.index({ workspaceId: 1, pinned: -1, createdAt: -1 })

export type AnnouncementDoc = InferSchemaType<typeof AnnouncementSchema> & { _id: mongoose.Types.ObjectId }

export const AnnouncementModel = mongoose.models.Announcement || mongoose.model('Announcement', AnnouncementSchema)
