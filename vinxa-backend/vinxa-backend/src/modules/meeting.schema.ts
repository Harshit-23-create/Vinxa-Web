import { z } from 'zod';
import { MEETING_STATUSES, RECORDING_MODES } from '../models/Meeting';

const title = z.string().trim().min(1).max(160);

export const createMeetingSchema = z.strictObject({
  title,
  agenda: z.string().trim().max(2000).optional(),
  language: z.string().trim().min(2).max(20).optional(),
  recordingMode: z.enum(RECORDING_MODES).optional(),
});

export const renameMeetingSchema = z.strictObject({
  title: title.optional(),
  agenda: z.string().trim().max(2000).optional(),
  language: z.string().trim().min(2).max(20).optional(),
}).refine((v) => v.title !== undefined || v.agenda !== undefined || v.language !== undefined, {
  message: 'At least one field (title, agenda, language) must be provided',
});

export const startRecordingSchema = z.strictObject({
  consentConfirmed: z.literal(true, 'Recording consent must be confirmed'),
  recordingMode: z.enum(RECORDING_MODES).optional(),
  language: z.string().trim().min(2).max(20).optional(),
});

export const sourceControlSchema = z.strictObject({
  source: z.enum(['mic', 'tab']),
  muted: z.boolean().optional(),
  active: z.boolean().optional(),
}).refine((v) => v.muted !== undefined || v.active !== undefined, {
  message: 'Specify muted or active',
});

export const createHighlightSchema = z.strictObject({
  timestampMs: z.coerce.number().int().min(0),
  title: z.string().trim().max(160).optional(),
  note: z.string().trim().min(1).max(2000),
  segmentId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
});

export const updateHighlightSchema = z.strictObject({
  title: z.string().trim().max(160).optional(),
  note: z.string().trim().min(1).max(2000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
}).refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');

export const renameSpeakerSchema = z.strictObject({
  label: z.string().trim().min(1).max(80),
});

export const listMeetingsSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  status: z.enum(MEETING_STATUSES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'startedAt', 'durationMs', 'title']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateMeetingInput = z.infer<typeof createMeetingSchema>;
export type UpdateMeetingInput = z.infer<typeof renameMeetingSchema>;
export type StartRecordingInput = z.infer<typeof startRecordingSchema>;
export type SourceControlInput = z.infer<typeof sourceControlSchema>;
export type CreateHighlightInput = z.infer<typeof createHighlightSchema>;
export type UpdateHighlightInput = z.infer<typeof updateHighlightSchema>;
export type ListMeetingsQuery = z.infer<typeof listMeetingsSchema>;
