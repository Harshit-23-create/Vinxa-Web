import type { Request, RequestHandler } from 'express';
import { requireAuth } from '../middleware/authenticate';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from '../modules/auth.schema';
import * as authService from '../services/auth.service';

const clientMeta = (req: Request) => ({
  userAgent: req.headers['user-agent'] ?? null,
  ip: req.ip ?? null,
});

export const register: RequestHandler = async (req, res) => {
  res.status(201).json(await authService.register(registerSchema.parse(req.body), clientMeta(req)));
};

export const login: RequestHandler = async (req, res) => {
  res.json(await authService.login(loginSchema.parse(req.body), clientMeta(req)));
};

export const refresh: RequestHandler = async (req, res) => {
  const { refreshToken } = refreshTokenSchema.parse(req.body);
  res.json(await authService.refreshSession(refreshToken, clientMeta(req)));
};

export const logout: RequestHandler = async (req, res) => {
  await authService.logout(requireAuth(req));
  res.status(204).end();
};

export const logoutAll: RequestHandler = async (req, res) => {
  await authService.logoutAll(requireAuth(req).userId);
  res.status(204).end();
};

export const forgotPassword: RequestHandler = async (req, res) => {
  const { email } = forgotPasswordSchema.parse(req.body);
  res.status(202).json(await authService.forgotPassword(email));
};

export const resetPassword: RequestHandler = async (req, res) => {
  res.json(await authService.resetPassword(resetPasswordSchema.parse(req.body)));
};

export const me: RequestHandler = async (req, res) => {
  res.json({ user: await authService.getUser(requireAuth(req).userId) });
};
