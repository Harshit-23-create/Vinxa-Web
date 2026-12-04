import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDatabase, ensureTestEnv, setupTestDatabase, teardownTestDatabase } from './helpers/db';

ensureTestEnv();

import { createApp } from '../src/app';
import { setEmailSender } from '../src/services/email.service';

const app = createApp();

describe('auth & users integration', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  }, 60_000);

  beforeEach(async () => {
    await clearTestDatabase();
    setEmailSender(null);
  });

  afterAll(async () => {
    setEmailSender(null);
    await teardownTestDatabase();
  });

  it('registers, logs in, refreshes with rotation, detects reuse, and logs out', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
      acceptPrivacyPolicy: true,
      recordingConsentDefault: true,
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTypeOf('string');
    expect(reg.body.refreshToken).toBeTypeOf('string');
    expect(reg.body.user.email).toBe('alice@example.com');
    expect(reg.body.user.privacyPolicyAcceptedAt).toBeTruthy();

    // Duplicate email rejected
    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice 2',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);

    // Login
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(login.status).toBe(200);
    const rt1 = login.body.refreshToken as string;

    // Refresh rotates token
    const refreshed = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rt1 });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.refreshToken).not.toBe(rt1);
    const accessAfterRefresh = refreshed.body.token as string;
    const rt2 = refreshed.body.refreshToken as string;

    // Reusing rt1 triggers reuse detection and revokes the session family
    const reused = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rt1 });
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    const meAfterReuse = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessAfterRefresh}`);
    expect(meAfterReuse.status).toBe(401);

    const rt2AfterReuse = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rt2 });
    expect(rt2AfterReuse.status).toBe(401);

    // Fresh login + logout
    const login2 = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(login2.status).toBe(200);
    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${login2.body.token}`);
    expect(logout.status).toBe(204);

    const meAfterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login2.body.token}`);
    expect(meAfterLogout.status).toBe(401);
  });

  it('completes forgot-password and single-use reset-password flow', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'OldPassword123!',
    });

    let capturedResetUrl = '';
    setEmailSender({
      async sendPasswordResetEmail(payload) {
        capturedResetUrl = payload.resetUrl;
        return { delivered: true, mode: 'smtp' };
      },
    });

    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'bob@example.com' });
    expect(forgot.status).toBe(202);
    expect(capturedResetUrl).toContain('token=');

    const token = new URL(capturedResetUrl).searchParams.get('token')!;
    const reset = await request(app).post('/api/v1/auth/reset-password').send({
      token,
      password: 'NewPassword456!',
    });
    expect(reset.status).toBe(200);

    // Single-use: second reset with same token fails
    const resetAgain = await request(app).post('/api/v1/auth/reset-password').send({
      token,
      password: 'AnotherPassword789!',
    });
    expect(resetAgain.status).toBe(400);

    // Old password fails, new password works
    const oldLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@example.com',
      password: 'OldPassword123!',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@example.com',
      password: 'NewPassword456!',
    });
    expect(newLogin.status).toBe(200);
  });

  it('retrieves and updates user profile, onboarding, and password', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Cara',
      email: 'cara@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token as string;

    const getMe = await request(app).get('/api/v1/users/me').set('Authorization', `Bearer ${token}`);
    expect(getMe.status).toBe(200);
    expect(getMe.body.user.onboardingCompleted).toBe(false);

    const onboarding = await request(app)
      .post('/api/v1/users/me/onboarding')
      .set('Authorization', `Bearer ${token}`)
      .send({
        onboardingCompleted: true,
        onboardingStep: 'done',
        privacyPolicyAccepted: true,
        recordingConsentDefault: true,
        preferredLanguage: 'en-GB',
      });
    expect(onboarding.status).toBe(200);
    expect(onboarding.body.user.onboardingCompleted).toBe(true);
    expect(onboarding.body.user.preferredLanguage).toBe('en-GB');
    expect(onboarding.body.user.privacyPolicyAcceptedAt).toBeTruthy();

    const changePwd = await request(app)
      .post('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password123!', newPassword: 'UpdatedPassword99!' });
    expect(changePwd.status).toBe(200);
  });
});
