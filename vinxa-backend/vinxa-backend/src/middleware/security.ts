import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from '../config/env';

export const securityHeaders = helmet();

export const corsPolicy = cors({
  origin: env.CLIENT_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'X-Requested-With'],
});

export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
});

const authLimiter = (limit: number, windowMs: number, skipSuccessfulRequests: boolean) =>
  rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } },
  });

export const loginRateLimit = authLimiter(10, 15 * 60 * 1000, true);
export const registerRateLimit = authLimiter(10, 60 * 60 * 1000, false);
export const passwordResetRateLimit = authLimiter(5, 15 * 60 * 1000, false);
export const refreshRateLimit = authLimiter(30, 15 * 60 * 1000, false);
