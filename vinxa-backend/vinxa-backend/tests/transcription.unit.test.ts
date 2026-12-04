import { describe, expect, it, vi } from 'vitest';
import { ensureTestEnv } from './helpers/db';

ensureTestEnv();

import { parseDueDate } from '../src/services/actionItem.service';
import { verifyIntelligenceOutput } from '../src/services/intelligence.service';
import { toSegments } from '../src/services/transcription.service';
import { logger } from '../src/utils/logger';
import { FRAME_MAGIC, FRAME_VERSION, parseBinaryAudioFrame } from '../src/websocket/protocol';

describe('transcription and protocol unit helpers', () => {
  it('splits consecutive words by speaker and applies timeline offset', () => {
    const segments = toSegments(
      [
        { word: 'Hello', punctuated_word: 'Hello', start: 0.5, end: 0.9, confidence: 0.95, speaker: 0 },
        { word: 'world', punctuated_word: 'world.', start: 1.0, end: 1.4, confidence: 0.9, speaker: 0 },
        { word: 'Hi', punctuated_word: 'Hi!', start: 1.6, end: 2.0, confidence: 0.98, speaker: 1 },
      ],
      2,
      5000,
      'mic',
    );
    expect(segments).toHaveLength(2);
    expect(segments[0]).toMatchObject({
      streamNumber: 2,
      source: 'mic',
      speaker: 0,
      text: 'Hello world.',
      startMs: 5500,
      endMs: 6400,
    });
    expect(segments[1]).toMatchObject({
      speaker: 1,
      text: 'Hi!',
      startMs: 6600,
      endMs: 7000,
    });
  });

  it('parses framed VXAF binary packets with source, seq, and captureTsMs', () => {
    const pcm = Buffer.alloc(3200, 1);
    const header = Buffer.alloc(20);
    header.write(FRAME_MAGIC, 0, 'ascii');
    header.writeUInt8(FRAME_VERSION, 4);
    header.writeUInt8(2, 5); // tab
    header.writeUInt16LE(0, 6);
    header.writeUInt32LE(42, 8);
    header.writeDoubleLE(1700000000000, 12);

    const parsed = parseBinaryAudioFrame(Buffer.concat([header, pcm]), 'framed');
    expect(parsed.framed).toBe(true);
    expect(parsed.source).toBe('tab');
    expect(parsed.seq).toBe(42);
    expect(parsed.captureTsMs).toBe(1700000000000);
    expect(parsed.pcm.length).toBe(3200);
  });

  it('rejects malformed framed binary packets', () => {
    expect(() => parseBinaryAudioFrame(Buffer.from('BAD!1234567890123456'), 'framed')).toThrow();
  });

  it('verifies intelligence evidence against actual segments and deduplicates items', () => {
    const segId = '65f1a2b3c4d5e6f7a8b9c0d1';
    const verified = verifyIntelligenceOutput(
      {
        summary: 'Team agreed on release date.',
        keyPoints: ['Release planned', 'Release planned'],
        highlights: ['Release discussion'],
        decisions: [
          {
            text: 'Ship on Friday',
            owner: null,
            deadline: null,
            evidence: [{ segmentId: segId, startMs: 1000, endMs: 2500, excerpt: 'ship on Friday' }],
          },
          {
            text: 'Ship on Friday',
            owner: null,
            deadline: null,
            evidence: [{ segmentId: segId, startMs: 1000, endMs: 2500, excerpt: 'ship on Friday' }],
          },
          {
            text: 'Hallucinated decision',
            owner: null,
            deadline: null,
            evidence: [{ segmentId: '65f1a2b3c4d5e6f7a8b9c099', startMs: 1000, endMs: 2500, excerpt: 'fake' }],
          },
        ],
        actions: [],
        suggestions: [],
        unresolvedQuestions: [],
      },
      [{ id: segId, text: 'Let us ship on Friday morning.', startMs: 1000, endMs: 3000 }],
    );

    expect(verified.keyPoints).toEqual(['Release planned']);
    expect(verified.decisions).toHaveLength(1);
    expect(verified.decisions[0].text).toBe('Ship on Friday');
  });

  it('parses explicit ISO dates and returns null for vague deadlines', () => {
    expect(parseDueDate('2026-12-20')?.toISOString().startsWith('2026-12-20')).toBe(true);
    expect(parseDueDate('next Tuesday')).toBeNull();
    expect(parseDueDate(null)).toBeNull();
  });

  it('redacts sensitive fields in structured logs', () => {
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    logger.info('Auth attempt', {
      userId: '123',
      password: 'secret-password',
      token: 'jwt-token',
      nested: { apiKey: 'dg-key', transcript: 'private speech' },
    });
    const output = String(spy.mock.calls[0]?.[0] ?? '');
    spy.mockRestore();
    expect(output).toContain('[REDACTED]');
    expect(output).not.toContain('secret-password');
    expect(output).not.toContain('jwt-token');
    expect(output).not.toContain('dg-key');
    expect(output).not.toContain('private speech');
  });
});
