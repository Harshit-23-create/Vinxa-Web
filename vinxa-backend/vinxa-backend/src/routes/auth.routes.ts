import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/authenticate';
import {
  loginRateLimit,
  passwordResetRateLimit,
  refreshRateLimit,
  registerRateLimit,
} from '../middleware/security';

export const authRouter = Router();

authRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

authRouter.post('/register', registerRateLimit, authController.register);
authRouter.post('/login', loginRateLimit, authController.login);
authRouter.post('/refresh', refreshRateLimit, authController.refresh);
authRouter.post('/forgot-password', passwordResetRateLimit, authController.forgotPassword);
authRouter.post('/reset-password', passwordResetRateLimit, authController.resetPassword);
authRouter.post('/logout', authenticate, authController.logout);
authRouter.post('/logout-all', authenticate, authController.logoutAll);
authRouter.get('/me', authenticate, authController.me);
