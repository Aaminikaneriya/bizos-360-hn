import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const SubtaskSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    done: { type: Boolean, default: false },
  },
  { _id: true },
)

const CommentSchema = new Schema(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    authorName: { type: String, required: true },
    authorInitials: { type: String, default: 'TM' },
    body: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
)

const TaskSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    key: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    status: { type: String, enum: ['todo', 'in_progress', 'review', 'done'], default: 'todo' },
    priority: { type: String, enum: ['urgent', 'high', 'medium', 'low'], default: 'medium' },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'Membership' },
    assigneeName: { type: String, default: '' },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    projectName: { type: String, default: 'Internal' },
    dueDate: { type: String, required: true },
    tags: { type: [String], default: [] },
    subtasks: { type: [SubtaskSchema], default: [] },
    comments: { type: [CommentSchema], default: [] },
  },
  { timestamps: true },
)

TaskSchema.index({ workspaceId: 1, status: 1 })
TaskSchema.index({ workspaceId: 1, projectId: 1 })

export type TaskDoc = InferSchemaType<typeof TaskSchema> & { _id: mongoose.Types.ObjectId }

export const TaskModel = mongoose.models.Task || mongoose.model('Task', TaskSchema)
