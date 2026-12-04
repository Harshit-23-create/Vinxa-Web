import { Router } from 'express';
import { getReady } from '../controllers/health.controller';
import { actionItemRouter } from './actionItem.routes';
import { authRouter } from './auth.routes';
import { dashboardRouter } from './dashboard.routes';
import { healthRouter } from './health.routes';
import { meetingRouter } from './meeting.routes';
import { userRouter } from './user.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.get('/ready', getReady);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/meetings', meetingRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/action-items', actionItemRouter);
