import { model, Schema, type InferSchemaType } from 'mongoose';

const passwordResetTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

passwordResetTokenSchema.index({ userId: 1, usedAt: 1, expiresAt: 1 });

export type PasswordResetTokenRecord = InferSchemaType<typeof passwordResetTokenSchema>;
export const PasswordResetToken = model('PasswordResetToken', passwordResetTokenSchema);
