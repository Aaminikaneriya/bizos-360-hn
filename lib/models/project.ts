import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const MilestoneSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    date: { type: String, required: true },
    state: { type: String, enum: ['done', 'current', 'upcoming'], default: 'upcoming' },
  },
  { _id: true },
)

const BudgetLineSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const ProjectSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    code: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client' },
    clientName: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    managerId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    managerName: { type: String, default: '' },
    teamIds: { type: [Schema.Types.ObjectId], ref: 'Membership', default: [] },
    startDate: { type: String, required: true },
    deadline: { type: String, required: true },
    budget: { type: Number, required: true, min: 0 },
    spent: { type: Number, default: 0, min: 0 },
    priority: { type: String, enum: ['urgent', 'high', 'medium', 'low'], default: 'medium' },
    status: { type: String, enum: ['planning', 'active', 'on_hold', 'completed'], default: 'planning' },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    milestones: { type: [MilestoneSchema], default: [] },
    budgetLines: { type: [BudgetLineSchema], default: [] },
  },
  { timestamps: true },
)

ProjectSchema.index({ workspaceId: 1, slug: 1 }, { unique: true })
ProjectSchema.index({ workspaceId: 1, status: 1 })

export type ProjectDoc = InferSchemaType<typeof ProjectSchema> & { _id: mongoose.Types.ObjectId }

export const ProjectModel = mongoose.models.Project || mongoose.model('Project', ProjectSchema)
