import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const AttendanceSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: 'Membership', required: true, index: true },
    memberName: { type: String, required: true },
    memberInitials: { type: String, default: 'TM' },
    kind: { type: String, enum: ['shift', 'leave'], required: true },
    // Shift / Check-in fields
    date: { type: String, default: '' },
    mode: { type: String, enum: ['In Office', 'Remote', 'On Leave'], default: 'In Office' },
    checkInAt: { type: String, default: '' },
    checkOutAt: { type: String, default: '' },
    workingMinutes: { type: Number, default: 0, min: 0 },
    location: { type: String, default: '' },
    // Leave fields
    leaveType: { type: String, enum: ['Annual', 'Sick', 'Remote Work', 'Parental', 'Personal'] },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    days: { type: Number, default: 1, min: 1 },
    reason: { type: String, default: '' },
    leaveStatus: { type: String, enum: ['pending', 'approved', 'declined'], default: 'pending' },
    overlapNote: { type: String, default: '' },
    reviewedById: { type: Schema.Types.ObjectId, ref: 'Membership' },
  },
  { timestamps: true },
)

AttendanceSchema.index({ workspaceId: 1, kind: 1, date: -1 })
AttendanceSchema.index({ workspaceId: 1, kind: 1, leaveStatus: 1 })

export type AttendanceDoc = InferSchemaType<typeof AttendanceSchema> & { _id: mongoose.Types.ObjectId }

export const AttendanceModel = mongoose.models.Attendance || mongoose.model('Attendance', AttendanceSchema)
