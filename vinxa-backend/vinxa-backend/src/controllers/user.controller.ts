import type { RequestHandler } from 'express';
import { requireAuth } from '../middleware/authenticate';
import { changePasswordSchema, onboardingSchema, updateProfileSchema } from '../modules/auth.schema';
import * as authService from '../services/auth.service';

export const getMe: RequestHandler = async (req, res) => {
  res.json({ user: await authService.getUser(requireAuth(req).userId) });
};

export const updateMe: RequestHandler = async (req, res) => {
  const input = updateProfileSchema.parse(req.body);
  res.json({ user: await authService.updateProfile(requireAuth(req).userId, input) });
};

export const updateOnboarding: RequestHandler = async (req, res) => {
  const input = onboardingSchema.parse(req.body);
  res.json({ user: await authService.updateOnboarding(requireAuth(req).userId, input) });
};

export const changePassword: RequestHandler = async (req, res) => {
  const auth = requireAuth(req);
  const input = changePasswordSchema.parse(req.body);
  res.json(await authService.changePassword(auth.userId, auth.sessionId, input));
};
