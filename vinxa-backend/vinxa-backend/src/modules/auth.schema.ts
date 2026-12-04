import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

// bcrypt ignores everything after 72 bytes.
const withinBcryptLimit = (value: string) => Buffer.byteLength(value, 'utf8') <= 72;
const passwordField = z.string().min(8).refine(withinBcryptLimit, 'Password must be at most 72 bytes');

export const registerSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  email,
  password: passwordField,
  acceptPrivacyPolicy: z.boolean().optional(),
  recordingConsentDefault: z.boolean().optional(),
  preferredLanguage: z.string().trim().min(2).max(20).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
});

export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1).refine(withinBcryptLimit, 'Password must be at most 72 bytes'),
});

export const refreshTokenSchema = z.strictObject({
  refreshToken: z.string().trim().min(16).max(512),
});

export const forgotPasswordSchema = z.strictObject({
  email,
});

export const resetPasswordSchema = z.strictObject({
  token: z.string().trim().min(16).max(512),
  password: passwordField,
});

export const updateProfileSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(80).optional(),
    preferredLanguage: z.string().trim().min(2).max(20).optional(),
    timezone: z.string().trim().min(1).max(80).optional(),
    onboardingCompleted: z.boolean().optional(),
    onboardingStep: z.string().trim().min(1).max(60).optional(),
    privacyPolicyAccepted: z.boolean().optional(),
    recordingConsentDefault: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one field must be provided');

export const onboardingSchema = z
  .strictObject({
    onboardingCompleted: z.boolean().optional(),
    onboardingStep: z.string().trim().min(1).max(60).optional(),
    privacyPolicyAccepted: z.boolean().optional(),
    recordingConsentDefault: z.boolean().optional(),
    preferredLanguage: z.string().trim().min(2).max(20).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one onboarding field must be provided');

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).refine(withinBcryptLimit, 'Password must be at most 72 bytes'),
  newPassword: passwordField,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
