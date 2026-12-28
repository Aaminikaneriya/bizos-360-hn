import mongoose, { Schema, type HydratedDocument } from 'mongoose'

const EmployeeDocumentSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    category: {
      type: String,
      enum: ['Contract', 'Offer Letter', 'ID Proof', 'Resume', 'Certificate', 'Policy', 'Other'],
      default: 'Other',
    },
    filename: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    mimeType: { type: String, default: 'application/pdf' },
    size: { type: Number, default: 0, min: 0 },
    uploadedByName: { type: String, default: 'Admin' },
    uploadedAt: { type: Date, default: Date.now },
    expiryDate: { type: String, default: '' },
  },
  { _id: true },
)

const ChecklistItemSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, default: 'General', trim: true, maxlength: 60 },
    dueDate: { type: String, default: '' },
    completed: { type: Boolean, default: false },
    completedAt: { type: String, default: '' },
    completedByName: { type: String, default: '' },
  },
  { _id: true },
)

const PerformanceReviewSchema = new Schema(
  {
    period: { type: String, required: true, trim: true, maxlength: 60 },
    reviewerId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    reviewerName: { type: String, required: true, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    goals: { type: String, default: '', trim: true, maxlength: 1200 },
    strengths: { type: String, default: '', trim: true, maxlength: 1200 },
    improvements: { type: String, default: '', trim: true, maxlength: 1200 },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Acknowledged'],
      default: 'Submitted',
    },
    reviewDate: { type: String, default: () => new Date().toISOString().slice(0, 10) },
  },
  { _id: true },
)

const EmployeeProfileSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    membershipId: { type: Schema.Types.ObjectId, ref: 'Membership', required: true, index: true },
    employeeCode: { type: String, required: true, trim: true, uppercase: true },
    employmentType: {
      type: String,
      enum: ['Full-time', 'Part-time', 'Contract', 'Intern', 'Freelance'],
      default: 'Full-time',
    },
    workMode: {
      type: String,
      enum: ['In Office', 'Remote', 'Hybrid'],
      default: 'Hybrid',
    },
    joiningDate: { type: String, default: '' },
    resignationDate: { type: String, default: '' },
    probationEndDate: { type: String, default: '' },
    reportingManagerId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    personalEmail: { type: String, default: '', trim: true, lowercase: true },
    dateOfBirth: { type: String, default: '' },
    gender: {
      type: String,
      enum: ['', 'Male', 'Female', 'Non-binary', 'Prefer not to say'],
      default: '',
    },
    nationality: { type: String, default: '', trim: true, maxlength: 80 },
    address: { type: String, default: '', trim: true, maxlength: 300 },
    emergencyContactName: { type: String, default: '', trim: true, maxlength: 120 },
    emergencyContactPhone: { type: String, default: '', trim: true, maxlength: 40 },
    emergencyContactRelation: { type: String, default: '', trim: true, maxlength: 60 },
    leaveAllowance: {
      annual: { type: Number, default: 20, min: 0, max: 365 },
      casual: { type: Number, default: 12, min: 0, max: 365 },
      paid: { type: Number, default: 15, min: 0, max: 365 },
      sick: { type: Number, default: 10, min: 0, max: 365 },
      personal: { type: Number, default: 5, min: 0, max: 365 },
      parental: { type: Number, default: 15, min: 0, max: 365 },
    },
    documents: { type: [EmployeeDocumentSchema], default: [] },
    onboardingChecklist: { type: [ChecklistItemSchema], default: [] },
    offboardingChecklist: { type: [ChecklistItemSchema], default: [] },
    performanceReviews: { type: [PerformanceReviewSchema], default: [] },
    hrNotes: { type: String, default: '', trim: true, maxlength: 2000 },
  },
  { timestamps: true },
)

EmployeeProfileSchema.index({ workspaceId: 1, membershipId: 1 }, { unique: true })
EmployeeProfileSchema.index({ workspaceId: 1, employeeCode: 1 }, { unique: true })

export type EmployeeProfileDoc = HydratedDocument<{
  workspaceId: mongoose.Types.ObjectId
  membershipId: mongoose.Types.ObjectId
  employeeCode: string
  employmentType: 'Full-time' | 'Part-time' | 'Contract' | 'Intern' | 'Freelance'
  workMode: 'In Office' | 'Remote' | 'Hybrid'
  joiningDate: string
  resignationDate: string
  probationEndDate: string
  reportingManagerId?: mongoose.Types.ObjectId
  personalEmail: string
  dateOfBirth: string
  gender: '' | 'Male' | 'Female' | 'Non-binary' | 'Prefer not to say'
  nationality: string
  address: string
  emergencyContactName: string
  emergencyContactPhone: string
  emergencyContactRelation: string
  leaveAllowance: {
    annual: number
    casual?: number
    paid?: number
    sick: number
    personal: number
    parental: number
  }
  documents: {
    _id: mongoose.Types.ObjectId
    title: string
    category: 'Contract' | 'Offer Letter' | 'ID Proof' | 'Resume' | 'Certificate' | 'Policy' | 'Other'
    filename: string
    url: string
    mimeType: string
    size: number
    uploadedByName: string
    uploadedAt: Date
    expiryDate: string
  }[]
  onboardingChecklist: {
    _id: mongoose.Types.ObjectId
    title: string
    category: string
    dueDate: string
    completed: boolean
    completedAt: string
    completedByName: string
  }[]
  offboardingChecklist: {
    _id: mongoose.Types.ObjectId
    title: string
    category: string
    dueDate: string
    completed: boolean
    completedAt: string
    completedByName: string
  }[]
  performanceReviews: {
    _id: mongoose.Types.ObjectId
    period: string
    reviewerId?: mongoose.Types.ObjectId
    reviewerName: string
    rating: number
    goals: string
    strengths: string
    improvements: string
    status: 'Draft' | 'Submitted' | 'Acknowledged'
    reviewDate: string
  }[]
  hrNotes: string
  createdAt: Date
  updatedAt: Date
}>

export const EmployeeProfileModel =
  mongoose.models.EmployeeProfile || mongoose.model('EmployeeProfile', EmployeeProfileSchema)
