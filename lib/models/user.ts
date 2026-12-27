import mongoose, { Schema, type InferSchemaType } from 'mongoose'

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    avatarInitials: { type: String, required: true, trim: true, maxlength: 4 },
    avatarUrl: { type: String, default: '' },
    phone: { type: String, default: '' },
    location: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },
    country: { type: String, default: '' },
    status: { type: String, enum: ['active', 'suspended', 'deactivated'], default: 'active', index: true },
    emailVerified: { type: Boolean, default: false },
    otpHash: { type: String, select: false },
    otpExpiresAt: { type: Date, select: false },
    otpPurpose: { type: String, enum: ['verify_email', 'reset_password'], select: false },
    verifyTokenHash: { type: String, select: false, index: true },
    verifyTokenExpiresAt: { type: Date, select: false },
    resetTokenHash: { type: String, select: false, index: true },
    resetTokenExpiresAt: { type: Date, select: false },
    twoFactorEnabled: { type: Boolean, default: false },
    activeWorkspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace' },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
)

export type UserDoc = InferSchemaType<typeof UserSchema> & { _id: mongoose.Types.ObjectId }

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema)
