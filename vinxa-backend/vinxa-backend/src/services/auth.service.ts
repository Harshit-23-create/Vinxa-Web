import { compare, hash } from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { env } from '../config/env';
import { AuthSession } from '../models/AuthSession';
import { PasswordResetToken } from '../models/PasswordResetToken';
import { RefreshToken } from '../models/RefreshToken';
import { User, type UserRecord } from '../models/User';
import type {
  ChangePasswordInput,
  LoginInput,
  OnboardingInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from '../modules/auth.schema';
import { AppError } from '../utils/errors';
import { generateOpaqueToken, hashOpaqueToken, signAccessToken, verifyAccessToken } from '../utils/jwt';
import { logger } from '../utils/logger';
import { CLOSE } from '../websocket/protocol';
import { endSessionStreams, endUserStreams } from '../websocket/registry';
import { sendPasswordResetEmail } from './email.service';

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so response time does not reveal which accounts exist.
const decoyHash = hash(randomBytes(32).toString('hex'), BCRYPT_ROUNDS);

export interface AuthContext {
  userId: string;
  sessionId: string;
}

export interface ClientMetadata {
  userAgent?: string | null;
  ip?: string | null;
}

function toPublicUser(user: UserRecord & { _id: unknown }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    onboardingCompleted: Boolean(user.onboardingCompleted),
    onboardingStep: user.onboardingStep ?? 'welcome',
    privacyPolicyAcceptedAt: user.privacyPolicyAcceptedAt ?? null,
    recordingConsentDefault: Boolean(user.recordingConsentDefault),
    preferredLanguage: user.preferredLanguage ?? 'en',
    timezone: user.timezone ?? 'UTC',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function openSession(userId: string, meta?: ClientMetadata) {
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = new Date((nowSec + env.JWT_TTL_SECONDS) * 1000);
  const refreshExpiresAt = new Date((nowSec + env.REFRESH_TOKEN_TTL_SECONDS) * 1000);
  const session = await AuthSession.create({ userId, expiresAt: refreshExpiresAt });
  const refreshToken = generateOpaqueToken(32);
  await RefreshToken.create({
    userId,
    sessionId: session._id,
    familyId: randomUUID(),
    tokenHash: hashOpaqueToken(refreshToken),
    expiresAt: refreshExpiresAt,
    userAgent: meta?.userAgent?.slice(0, 300) ?? null,
    ip: meta?.ip?.slice(0, 100) ?? null,
  });
  return {
    token: signAccessToken(userId, session.id, expiresAt),
    expiresAt,
    refreshToken,
    refreshExpiresAt,
  };
}

export async function register(
  { name, email, password, acceptPrivacyPolicy, recordingConsentDefault, preferredLanguage, timezone }: RegisterInput,
  meta?: ClientMetadata,
) {
  const passwordHash = await hash(password, BCRYPT_ROUNDS);
  try {
    const user = await User.create({
      name,
      email,
      passwordHash,
      ...(acceptPrivacyPolicy ? { privacyPolicyAcceptedAt: new Date() } : {}),
      ...(recordingConsentDefault !== undefined ? { recordingConsentDefault } : {}),
      ...(preferredLanguage ? { preferredLanguage } : {}),
      ...(timezone ? { timezone } : {}),
    });
    return { user: toPublicUser(user), ...(await openSession(user.id, meta)) };
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    throw error;
  }
}

export async function login({ email, password }: LoginInput, meta?: ClientMetadata) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await compare(password, user?.passwordHash ?? (await decoyHash));
  if (!user || !matches) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  return { user: toPublicUser(user), ...(await openSession(user.id, meta)) };
}

export async function refreshSession(refreshToken: string, meta?: ClientMetadata) {
  const tokenHash = hashOpaqueToken(refreshToken);
  const existing = await RefreshToken.findOne({ tokenHash });
  if (!existing) throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token');

  const now = new Date();
  if (existing.revokedAt) {
    // Reuse detection: revoke entire token family and active session.
    await Promise.all([
      RefreshToken.updateMany({ familyId: existing.familyId, revokedAt: null }, { $set: { revokedAt: now } }),
      AuthSession.updateOne({ _id: existing.sessionId, revokedAt: null }, { $set: { revokedAt: now } }),
      endSessionStreams(String(existing.sessionId), CLOSE.SESSION_ENDED, 'Session revoked due to token reuse'),
    ]);
    throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Refresh token has already been used');
  }

  if (existing.expiresAt <= now) {
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired');
  }

  const nextRefreshToken = generateOpaqueToken(32);
  const nextHash = hashOpaqueToken(nextRefreshToken);
  const rotated = await RefreshToken.findOneAndUpdate(
    { _id: existing._id, revokedAt: null },
    { $set: { revokedAt: now, replacedByTokenHash: nextHash } },
    { returnDocument: 'after' },
  );
  if (!rotated) {
    await RefreshToken.updateMany({ familyId: existing.familyId, revokedAt: null }, { $set: { revokedAt: now } });
    throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Refresh token has already been used');
  }

  const session = await AuthSession.findOne({
    _id: existing.sessionId,
    userId: existing.userId,
    revokedAt: null,
    expiresAt: { $gt: now },
  });
  if (!session) throw new AppError(401, 'SESSION_REVOKED', 'Session is no longer active');

  const user = await User.findById(existing.userId);
  if (!user) throw new AppError(401, 'ACCOUNT_NOT_FOUND', 'Account no longer exists');

  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = new Date((nowSec + env.JWT_TTL_SECONDS) * 1000);
  const refreshExpiresAt = new Date((nowSec + env.REFRESH_TOKEN_TTL_SECONDS) * 1000);

  if (session.expiresAt < refreshExpiresAt) {
    session.expiresAt = refreshExpiresAt;
    await session.save();
  }

  await RefreshToken.create({
    userId: existing.userId,
    sessionId: existing.sessionId,
    familyId: existing.familyId,
    tokenHash: nextHash,
    expiresAt: refreshExpiresAt,
    userAgent: meta?.userAgent?.slice(0, 300) ?? existing.userAgent,
    ip: meta?.ip?.slice(0, 100) ?? existing.ip,
  });

  return {
    user: toPublicUser(user),
    token: signAccessToken(user.id, session.id, expiresAt),
    expiresAt,
    refreshToken: nextRefreshToken,
    refreshExpiresAt,
  };
}

export async function authenticateToken(token: string): Promise<AuthContext> {
  let context: AuthContext;
  try {
    context = verifyAccessToken(token);
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired token');
  }
  const active = await AuthSession.exists({
    _id: context.sessionId,
    userId: context.userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!active) throw new AppError(401, 'SESSION_REVOKED', 'Session is no longer active');
  return context;
}

export async function logout({ sessionId, userId }: AuthContext) {
  const now = new Date();
  await Promise.all([
    AuthSession.updateOne({ _id: sessionId, userId, revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshToken.updateMany({ sessionId, userId, revokedAt: null }, { $set: { revokedAt: now } }),
  ]);
  await endSessionStreams(sessionId, CLOSE.SESSION_ENDED, 'Logged out');
}

export async function logoutAll(userId: string) {
  const now = new Date();
  await Promise.all([
    AuthSession.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now } }),
  ]);
  await endUserStreams(userId, CLOSE.SESSION_ENDED, 'All sessions logged out');
}

export async function forgotPassword(email: string) {
  const genericResponse = {
    message: 'If an account exists for that email, a password reset link has been sent.',
  };
  const user = await User.findOne({ email });
  if (!user) return genericResponse;

  const now = new Date();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(now.getTime() + env.PASSWORD_RESET_TTL_SECONDS * 1000);

  await PasswordResetToken.updateMany({ userId: user._id, usedAt: null }, { $set: { usedAt: now } });
  await PasswordResetToken.create({ userId: user._id, tokenHash, expiresAt });

  const baseResetUrl = env.FRONTEND_RESET_URL ?? `${env.CLIENT_ORIGIN[0]}/reset-password`;
  const separator = baseResetUrl.includes('?') ? '&' : '?';
  const resetUrl = `${baseResetUrl}${separator}token=${encodeURIComponent(rawToken)}`;

  try {
    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
      expiresMinutes: Math.max(1, Math.round(env.PASSWORD_RESET_TTL_SECONDS / 60)),
    });
  } catch (error) {
    logger.error('Failed to send password reset email', { userId: String(user._id), error });
  }

  return genericResponse;
}

export async function resetPassword({ token, password }: ResetPasswordInput) {
  const now = new Date();
  const tokenHash = hashOpaqueToken(token);
  const resetDoc = await PasswordResetToken.findOneAndUpdate(
    { tokenHash, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { returnDocument: 'after' },
  );
  if (!resetDoc) {
    throw new AppError(400, 'INVALID_RESET_TOKEN', 'Password reset token is invalid or expired');
  }

  const passwordHash = await hash(password, BCRYPT_ROUNDS);
  const user = await User.findByIdAndUpdate(resetDoc.userId, { $set: { passwordHash } }, { returnDocument: 'after' });
  if (!user) throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account no longer exists');

  await logoutAll(String(user._id));
  return { message: 'Password has been reset successfully. Please log in again.' };
}

export async function getUser(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(401, 'ACCOUNT_NOT_FOUND', 'Account no longer exists');
  return toPublicUser(user);
}

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  const update: Record<string, unknown> = {};
  if (input.name !== undefined) update.name = input.name;
  if (input.preferredLanguage !== undefined) update.preferredLanguage = input.preferredLanguage;
  if (input.timezone !== undefined) update.timezone = input.timezone;
  if (input.onboardingCompleted !== undefined) update.onboardingCompleted = input.onboardingCompleted;
  if (input.onboardingStep !== undefined) update.onboardingStep = input.onboardingStep;
  if (input.recordingConsentDefault !== undefined) update.recordingConsentDefault = input.recordingConsentDefault;
  if (input.privacyPolicyAccepted !== undefined) {
    update.privacyPolicyAcceptedAt = input.privacyPolicyAccepted ? new Date() : null;
  }

  const user = await User.findByIdAndUpdate(userId, { $set: update }, { returnDocument: 'after', runValidators: true });
  if (!user) throw new AppError(401, 'ACCOUNT_NOT_FOUND', 'Account no longer exists');
  return toPublicUser(user);
}

export function updateOnboarding(userId: string, input: OnboardingInput) {
  return updateProfile(userId, input);
}

export async function changePassword(userId: string, sessionId: string, { currentPassword, newPassword }: ChangePasswordInput) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new AppError(401, 'ACCOUNT_NOT_FOUND', 'Account no longer exists');
  const matches = await compare(currentPassword, user.passwordHash);
  if (!matches) throw new AppError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect');

  user.passwordHash = await hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  const now = new Date();
  await Promise.all([
    AuthSession.updateMany({ userId, _id: { $ne: sessionId }, revokedAt: null }, { $set: { revokedAt: now } }),
    RefreshToken.updateMany({ userId, sessionId: { $ne: sessionId }, revokedAt: null }, { $set: { revokedAt: now } }),
  ]);

  return { message: 'Password updated successfully' };
}
