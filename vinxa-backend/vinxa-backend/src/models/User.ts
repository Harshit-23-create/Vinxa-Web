import { model, Schema, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    onboardingCompleted: { type: Boolean, default: false },
    onboardingStep: { type: String, default: 'welcome', trim: true, maxlength: 60 },
    privacyPolicyAcceptedAt: { type: Date, default: null },
    recordingConsentDefault: { type: Boolean, default: false },
    preferredLanguage: { type: String, default: 'en', trim: true, maxlength: 20 },
    timezone: { type: String, default: 'UTC', trim: true, maxlength: 80 },
  },
  { timestamps: true },
);

export type UserRecord = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
