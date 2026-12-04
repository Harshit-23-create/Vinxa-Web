import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middleware/authenticate';

export const userRouter = Router();

userRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

userRouter.use(authenticate);

userRouter.get('/me', userController.getMe);
userRouter.patch('/me', userController.updateMe);
userRouter.post('/me/onboarding', userController.updateOnboarding);
userRouter.post('/me/password', userController.changePassword);
