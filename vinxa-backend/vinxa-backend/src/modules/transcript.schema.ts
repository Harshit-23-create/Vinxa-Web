import { z } from 'zod';
import { AUDIO_SOURCES } from '../models/RecordingSession';

export const listTranscriptSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  q: z.string().trim().max(200).optional(),
  speaker: z.coerce.number().int().min(0).optional(),
  source: z.enum(AUDIO_SOURCES).optional(),
});

export type ListTranscriptQuery = z.infer<typeof listTranscriptSchema>;
