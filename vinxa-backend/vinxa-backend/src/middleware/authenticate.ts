import type { Request, RequestHandler } from 'express';
import { authenticateToken, type AuthContext } from '../services/auth.service';
import { AppError } from '../utils/errors';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '')?.[1];
  if (!token) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required');
  req.auth = await authenticateToken(token);
  next();
};

export function requireAuth(req: Request): AuthContext {
  if (!req.auth) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required');
  return req.auth;
}
