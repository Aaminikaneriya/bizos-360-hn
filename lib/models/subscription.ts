import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const SubscriptionSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, unique: true, index: true },
    planId: { type: String, enum: ['free', 'starter', 'professional', 'business'], default: 'free', required: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], default: 'monthly', required: true },
    status: {
      type: String,
      enum: ['active', 'trialing', 'pending_payment', 'past_due', 'canceled'],
      default: 'active',
      required: true,
    },
    seatLimit: { type: Number, default: 2, required: true },
    stripeCustomerId: { type: String, default: '' },
    stripeSubscriptionId: { type: String, default: '' },
    stripeCheckoutSessionId: { type: String, default: '' },
    currentPeriodEnd: { type: Date },
    lastWebhookEventId: { type: String, default: '' },
  },
  { timestamps: true },
)

export type SubscriptionDoc = InferSchemaType<typeof SubscriptionSchema> & { _id: mongoose.Types.ObjectId }

export const SubscriptionModel = mongoose.models.Subscription || mongoose.model('Subscription', SubscriptionSchema)
