import { describe, expect, it } from 'vitest';
import {
  createMeetingSchema,
  listMeetingsSchema,
  renameMeetingSchema,
  sourceControlSchema,
  startRecordingSchema,
} from '../src/modules/meeting.schema';

describe('meeting request validation', () => {
  it('rejects empty titles', () => expect(createMeetingSchema.safeParse({ title: ' ' }).success).toBe(false));
  it('accepts optional agenda, language, and recordingMode', () => {
    const parsed = createMeetingSchema.parse({
      title: 'Architecture Sync',
      agenda: 'Review Q2 roadmap',
      language: 'en-US',
      recordingMode: 'combined',
    });
    expect(parsed.recordingMode).toBe('combined');
    expect(parsed.language).toBe('en-US');
  });
  it('requires recording consent', () => expect(startRecordingSchema.safeParse({ consentConfirmed: false }).success).toBe(false));
  it('applies safe pagination defaults', () => {
    const parsed = listMeetingsSchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(20);
    expect(parsed.sortBy).toBe('createdAt');
    expect(parsed.sortOrder).toBe('desc');
  });
  it('rejects excessive page size', () => expect(listMeetingsSchema.safeParse({ limit: 1000 }).success).toBe(false));
  it('requires at least one field on rename/update', () => {
    expect(renameMeetingSchema.safeParse({}).success).toBe(false);
  });
  it('validates source control payloads', () => {
    expect(sourceControlSchema.safeParse({ source: 'mic', muted: true }).success).toBe(true);
    expect(sourceControlSchema.safeParse({ source: 'mic' }).success).toBe(false);
  });
});
