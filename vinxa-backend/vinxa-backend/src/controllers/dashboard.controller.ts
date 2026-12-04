import type { RequestHandler } from 'express';
import { requireAuth } from '../middleware/authenticate';
import { dashboardQuerySchema } from '../modules/dashboard.schema';
import { getDashboardStats, getRecentMeetings } from '../services/dashboard.service';

export const stats: RequestHandler = async (req, res) => {
  const query = dashboardQuerySchema.parse(req.query);
  res.json(await getDashboardStats(requireAuth(req).userId, query));
};

export const recent: RequestHandler = async (req, res) => {
  const query = dashboardQuerySchema.parse(req.query);
  res.json(await getRecentMeetings(requireAuth(req).userId, query));
};
