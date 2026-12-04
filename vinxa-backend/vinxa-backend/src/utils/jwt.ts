import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';

const ISSUER = 'vinxa-api';
const AUDIENCE = 'vinxa-client';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const claimsSchema = z.object({ sub: objectId, jti: objectId });

export function signAccessToken(userId: string, sessionId: string, expiresAt: Date) {
  return jwt.sign({ exp: Math.floor(expiresAt.getTime() / 1000) }, env.JWT_SECRET, {
    algorithm: 'HS256',
    issuer: ISSUER,
    audience: AUDIENCE,
    subject: userId,
    jwtid: sessionId,
  });
}

export function verifyAccessToken(token: string) {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE });
  const claims = claimsSchema.parse(payload);
  return { userId: claims.sub, sessionId: claims.jti };
}

export function generateOpaqueToken(byteLength = 32): string {
  return randomBytes(byteLength).toString('base64url');
}

export function hashOpaqueToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
