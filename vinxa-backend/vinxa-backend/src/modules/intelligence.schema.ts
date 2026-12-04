import { z } from 'zod';
import { ACTION_ITEM_PRIORITIES, ACTION_ITEM_STATUSES } from '../models/ActionItem';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const evidenceInputSchema = z.strictObject({
  segmentId: objectId,
  startMs: z.number().int().nonnegative(),
  endMs: z.number().int().nonnegative(),
  excerpt: z.string().min(1).max(2000),
});

const itemInputSchema = z.strictObject({
  text: z.string().trim().min(1).max(1000),
  owner: z.string().trim().max(120).nullable().optional().default(null),
  deadline: z.string().trim().max(120).nullable().optional().default(null),
  evidence: z.array(evidenceInputSchema).default([]),
});

export const updateNotesSchema = z
  .strictObject({
    summary: z.string().trim().min(1).max(10_000).optional(),
    keyPoints: z.array(z.string().trim().min(1).max(1000)).max(50).optional(),
    highlights: z.array(z.string().trim().min(1).max(1000)).max(50).optional(),
    decisions: z.array(itemInputSchema).max(100).optional(),
    actions: z.array(itemInputSchema).max(100).optional(),
    unresolvedQuestions: z.array(z.string().trim().min(1).max(1000)).max(50).optional(),
    userNotes: z.string().max(20_000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'At least one notes field must be provided');

export const retryNotesSchema = z
  .strictObject({
    preserveUserEdits: z.boolean().default(true),
  })
  .optional()
  .default({ preserveUserEdits: true });

export const createActionItemSchema = z.strictObject({
  text: z.string().trim().min(1).max(1000),
  owner: z.string().trim().max(120).nullable().optional(),
  deadline: z.string().trim().max(120).nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
  status: z.enum(ACTION_ITEM_STATUSES).optional(),
  priority: z.enum(ACTION_ITEM_PRIORITIES).optional(),
});

export const updateActionItemSchema = z
  .strictObject({
    text: z.string().trim().min(1).max(1000).optional(),
    owner: z.string().trim().max(120).nullable().optional(),
    deadline: z.string().trim().max(120).nullable().optional(),
    dueDate: z.coerce.date().nullable().optional(),
    status: z.enum(ACTION_ITEM_STATUSES).optional(),
    priority: z.enum(ACTION_ITEM_PRIORITIES).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');

export const listActionItemsSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(ACTION_ITEM_STATUSES).optional(),
  priority: z.enum(ACTION_ITEM_PRIORITIES).optional(),
  meetingId: objectId.optional(),
  overdue: z.enum(['true', 'false']).optional(),
  upcomingDays: z.coerce.number().int().min(1).max(365).optional(),
  q: z.string().trim().max(120).optional(),
});

export const exportMeetingSchema = z.strictObject({
  format: z.enum(['md', 'txt', 'json']).default('md'),
});

export type UpdateNotesInput = z.infer<typeof updateNotesSchema>;
export type CreateActionItemInput = z.infer<typeof createActionItemSchema>;
export type UpdateActionItemInput = z.infer<typeof updateActionItemSchema>;
export type ListActionItemsQuery = z.infer<typeof listActionItemsSchema>;
export type ExportFormat = z.infer<typeof exportMeetingSchema>['format'];
