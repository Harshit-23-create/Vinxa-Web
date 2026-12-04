import { Router } from 'express';
import { recent, stats } from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/authenticate';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);
dashboardRouter.get('/', stats);
dashboardRouter.get('/stats', stats);
dashboardRouter.get('/recent', recent);
