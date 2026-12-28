import mongoose, { Schema, type HydratedDocument } from 'mongoose'

const BreakEntrySchema = new Schema(
  {
    startAt: { type: String, required: true },
    endAt: { type: String, default: '' },
    minutes: { type: Number, default: 0, min: 0 },
  },
  { _id: true },
)

const AttendanceSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: 'Membership', required: true, index: true },
    memberName: { type: String, required: true },
    memberInitials: { type: String, default: 'TM' },
    kind: { type: String, enum: ['shift', 'leave'], required: true },
    // Shift / Check-in fields
    date: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },
    mode: { type: String, enum: ['In Office', 'Remote', 'On Leave'], default: 'In Office' },
    attendanceStatus: {
      type: String,
      enum: ['Present', 'Late', 'Half-day', 'Absent', 'On Leave'],
      default: 'Present',
    },
    checkInAt: { type: String, default: '' },
    checkOutAt: { type: String, default: '' },
    breakMinutes: { type: Number, default: 0, min: 0 },
    activeBreakStartAt: { type: String, default: '' },
    breaks: { type: [BreakEntrySchema], default: [] },
    workingMinutes: { type: Number, default: 0, min: 0 },
    location: { type: String, default: '' },
    // Manual correction & audit trail
    isManualCorrection: { type: Boolean, default: false },
    correctedById: { type: Schema.Types.ObjectId, ref: 'Membership' },
    correctedByName: { type: String, default: '' },
    correctionNote: { type: String, default: '', trim: true, maxlength: 500 },
    correctedAt: { type: Date },
    // Leave fields
    leaveType: {
      type: String,
      enum: ['Casual', 'Sick', 'Paid', 'Unpaid', 'Annual', 'Remote Work', 'Parental', 'Personal'],
    },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    days: { type: Number, default: 1, min: 1 },
    reason: { type: String, default: '' },
    leaveStatus: {
      type: String,
      enum: ['pending', 'approved', 'declined', 'cancelled'],
      default: 'pending',
    },
    overlapNote: { type: String, default: '' },
    reviewedById: { type: Schema.Types.ObjectId, ref: 'Membership' },
    reviewedByName: { type: String, default: '' },
    reviewNote: { type: String, default: '', trim: true, maxlength: 500 },
    reviewedAt: { type: Date },
  },
  { timestamps: true },
)

AttendanceSchema.index({ workspaceId: 1, kind: 1, date: -1 })
AttendanceSchema.index({ workspaceId: 1, kind: 1, leaveStatus: 1 })
AttendanceSchema.index({ workspaceId: 1, membershipId: 1, kind: 1, startDate: 1, endDate: 1 })
// Prevent duplicate daily shift records per member in a workspace
AttendanceSchema.index(
  { workspaceId: 1, membershipId: 1, date: 1 },
  {
    unique: true,
    partialFilterExpression: { kind: 'shift', date: { $gt: '' } },
    name: 'uniq_workspace_member_shift_date',
  },
)

export type AttendanceDoc = HydratedDocument<{
  workspaceId: mongoose.Types.ObjectId
  membershipId: mongoose.Types.ObjectId
  memberName: string
  memberInitials: string
  kind: 'shift' | 'leave'
  date: string
  timezone: string
  mode: 'In Office' | 'Remote' | 'On Leave'
  attendanceStatus: 'Present' | 'Late' | 'Half-day' | 'Absent' | 'On Leave'
  checkInAt: string
  checkOutAt: string
  breakMinutes: number
  activeBreakStartAt: string
  breaks: { _id: mongoose.Types.ObjectId; startAt: string; endAt: string; minutes: number }[]
  workingMinutes: number
  location: string
  isManualCorrection: boolean
  correctedById?: mongoose.Types.ObjectId
  correctedByName: string
  correctionNote: string
  correctedAt?: Date
  leaveType?: 'Casual' | 'Sick' | 'Paid' | 'Unpaid' | 'Annual' | 'Remote Work' | 'Parental' | 'Personal'
  startDate: string
  endDate: string
  days: number
  reason: string
  leaveStatus: 'pending' | 'approved' | 'declined' | 'cancelled'
  overlapNote: string
  reviewedById?: mongoose.Types.ObjectId
  reviewedByName: string
  reviewNote: string
  reviewedAt?: Date
  createdAt: Date
  updatedAt: Date
}>

export const AttendanceModel =
  mongoose.models.Attendance || mongoose.model('Attendance', AttendanceSchema)
