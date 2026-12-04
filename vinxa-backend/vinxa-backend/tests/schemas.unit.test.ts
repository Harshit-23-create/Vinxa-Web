import { describe, expect, it } from 'vitest';
import { ensureTestEnv } from './helpers/db';

ensureTestEnv();

import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  onboardingSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../src/modules/auth.schema';
import { dashboardQuerySchema } from '../src/modules/dashboard.schema';
import {
  createActionItemSchema,
  exportMeetingSchema,
  listActionItemsSchema,
  updateNotesSchema,
} from '../src/modules/intelligence.schema';
import { listTranscriptSchema } from '../src/modules/transcript.schema';
import { generateOpaqueToken, hashOpaqueToken, signAccessToken, verifyAccessToken } from '../src/utils/jwt';

describe('auth, dashboard, intelligence schemas and JWT helpers', () => {
  it('validates registration, login, refresh, reset, and onboarding schemas', () => {
    expect(registerSchema.safeParse({ name: 'Test', email: 'BAD', password: 'Password123!' }).success).toBe(false);
    expect(registerSchema.safeParse({ name: 'Test', email: 'test@example.com', password: 'short' }).success).toBe(false);
    expect(
      registerSchema.safeParse({
        name: 'Test',
        email: 'test@example.com',
        password: 'a'.repeat(73),
      }).success,
    ).toBe(false);

    expect(loginSchema.safeParse({ email: 'TEST@Example.com', password: 'x' }).data?.email).toBe('test@example.com');
    expect(refreshTokenSchema.safeParse({ refreshToken: 'short' }).success).toBe(false);
    expect(forgotPasswordSchema.safeParse({ email: 'user@example.com' }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ token: 'x'.repeat(32), password: 'NewPassword123!' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({}).success).toBe(false);
    expect(onboardingSchema.safeParse({ privacyPolicyAccepted: true, onboardingCompleted: true }).success).toBe(true);
    expect(changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'NewPassword123!' }).success).toBe(true);
  });

  it('validates dashboard, transcript, export, and action-item query schemas', () => {
    expect(dashboardQuerySchema.parse({}).limit).toBe(5);
    expect(listTranscriptSchema.parse({}).limit).toBe(100);
    expect(exportMeetingSchema.parse({}).format).toBe('md');
    expect(exportMeetingSchema.safeParse({ format: 'pdf' }).success).toBe(false);
    expect(updateNotesSchema.safeParse({}).success).toBe(false);
    expect(createActionItemSchema.safeParse({ text: 'Send deck', priority: 'high' }).success).toBe(true);
    expect(listActionItemsSchema.parse({ overdue: 'true' }).overdue).toBe('true');
  });

  it('signs and verifies access tokens and hashes opaque tokens deterministically', () => {
    const userId = '65f1a2b3c4d5e6f7a8b9c0d1';
    const sessionId = '65f1a2b3c4d5e6f7a8b9c0d2';
    const expiresAt = new Date(Date.now() + 60_000);
    const jwt = signAccessToken(userId, sessionId, expiresAt);
    expect(verifyAccessToken(jwt)).toEqual({ userId, sessionId });

    const opaque = generateOpaqueToken(32);
    expect(opaque.length).toBeGreaterThan(30);
    expect(hashOpaqueToken(opaque)).toHaveLength(64);
    expect(hashOpaqueToken(opaque)).toBe(hashOpaqueToken(opaque));
  });
});
