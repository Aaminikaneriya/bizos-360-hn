import type mongoose from 'mongoose'
import { ActivityLogModel } from '@/lib/models/activity-log'

export async function logActivity({
  workspaceId,
  actorId,
  actorName,
  actorInitials = 'SY',
  action,
  target,
  type,
  metadata,
}: {
  workspaceId: mongoose.Types.ObjectId | string
  actorId?: mongoose.Types.ObjectId | string
  actorName: string
  actorInitials?: string
  action: string
  target: string
  type: 'payment' | 'task' | 'client' | 'project' | 'comment' | 'leave' | 'team' | 'billing' | 'security' | 'announcement'
  metadata?: Record<string, unknown>
}) {
  await ActivityLogModel.create({
    workspaceId,
    actorId,
    actorName,
    actorInitials,
    action,
    target,
    type,
    metadata,
  })
}
