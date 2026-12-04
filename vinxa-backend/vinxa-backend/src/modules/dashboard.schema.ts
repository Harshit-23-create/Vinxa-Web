import { z } from 'zod';
import { MEETING_STATUSES } from '../models/Meeting';

export const dashboardQuerySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  status: z.enum(MEETING_STATUSES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'endedAt', 'durationMs', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  limit: z.coerce.number().int().min(1).max(50).default(5),
});

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
