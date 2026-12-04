import { z } from 'zod';
import type { AudioSource } from '../models/RecordingSession';

export const SUBPROTOCOL = 'vinxa.v1';
export const TOKEN_PROTOCOL_PREFIX = 'bearer.';

export const AUDIO_FORMAT = { encoding: 'linear16', sampleRate: 16000, channels: 1 } as const;
export const BYTES_PER_SECOND = AUDIO_FORMAT.sampleRate * AUDIO_FORMAT.channels * 2;
export const MAX_FRAME_BYTES = BYTES_PER_SECOND;
export const MAX_CONTROL_BYTES = 4096;

// Optional 20-byte framed binary header: 'VXAF' (4) + version (1) + source (1) + flags (2) + seq (4) + captureTsMs (8)
export const FRAME_MAGIC = 'VXAF';
export const FRAME_VERSION = 1;
export const FRAME_HEADER_BYTES = 20;

export const SOURCE_CODE_MAP: Record<number, AudioSource> = {
  0: 'combined',
  1: 'mic',
  2: 'tab',
};

export const CLOSE = {
  NORMAL: 1000,
  GOING_AWAY: 1001,
  POLICY: 1008,
  INTERNAL: 1011,
  OVERLOADED: 1013,
  SUPERSEDED: 4001,
  SESSION_ENDED: 4003,
  NOT_RECORDING: 4009,
} as const;

export const clientMessageSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('audio.start'),
    format: z.strictObject({
      encoding: z.literal(AUDIO_FORMAT.encoding),
      sampleRate: z.literal(AUDIO_FORMAT.sampleRate),
      channels: z.literal(AUDIO_FORMAT.channels),
    }),
    framing: z.enum(['raw', 'framed']).optional(),
    sources: z.array(z.enum(['mic', 'tab', 'combined'])).min(1).max(2).optional(),
  }),
  z.strictObject({ type: z.literal('audio.stop') }),
  z.strictObject({ type: z.literal('audio.pause') }),
  z.strictObject({ type: z.literal('audio.resume') }),
  z.strictObject({
    type: z.literal('source.state'),
    source: z.enum(['mic', 'tab']),
    muted: z.boolean().optional(),
    active: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal('highlight.add'),
    timestampMs: z.number().int().min(0).optional(),
    title: z.string().trim().max(160).optional(),
    note: z.string().trim().min(1).max(2000),
    segmentId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  }),
  z.strictObject({ type: z.literal('ping') }),
]);

export type ClientControlMessage = z.infer<typeof clientMessageSchema>;

export interface ParsedBinaryFrame {
  framed: boolean;
  source: AudioSource | null;
  seq: number | null;
  captureTsMs: number | null;
  pcm: Buffer;
}

export function parseBinaryAudioFrame(buffer: Buffer, framing: 'raw' | 'framed'): ParsedBinaryFrame {
  if (framing === 'raw') {
    return { framed: false, source: null, seq: null, captureTsMs: null, pcm: buffer };
  }
  if (buffer.length < FRAME_HEADER_BYTES) {
    throw new Error('Framed audio packet shorter than 20-byte header');
  }
  if (buffer.subarray(0, 4).toString('ascii') !== FRAME_MAGIC) {
    throw new Error('Invalid framed audio magic header');
  }
  const version = buffer.readUInt8(4);
  if (version !== FRAME_VERSION) {
    throw new Error(`Unsupported frame version ${version}`);
  }
  const sourceCode = buffer.readUInt8(5);
  const source = SOURCE_CODE_MAP[sourceCode];
  if (!source) {
    throw new Error(`Unsupported audio source code ${sourceCode}`);
  }
  const seq = buffer.readUInt32LE(8);
  const captureTsMs = buffer.readDoubleLE(12);
  if (!Number.isFinite(captureTsMs) || captureTsMs < 0) {
    throw new Error('Invalid capture timestamp');
  }
  return {
    framed: true,
    source,
    seq,
    captureTsMs,
    pcm: buffer.subarray(FRAME_HEADER_BYTES),
  };
}

export interface AudioSink {
  readonly streamNumber: number;
  readonly source: AudioSource;
  write(chunk: Buffer): void;
  bufferedBytes(): number;
  recordProgress(stats: {
    receivedBytes: number;
    receivedFrames: number;
    lastSeq: number;
    gaps?: { fromSeq: number; toSeq: number; atMs: number; reason: string }[];
  }): void;
  /** Flushes pending audio and resolves once all results have been handled. */
  finish(status?: 'finalized' | 'paused' | 'interrupted'): Promise<void>;
  abort(status?: 'interrupted' | 'failed'): void;
}

export interface SinkContext {
  meetingId: string;
  userId: string;
  source: AudioSource;
  language: string;
  timelineOffsetMs: number;
  emit(event: { type: string; [key: string]: unknown }): void;
  fail(error: Error): void;
}

export type SinkFactory = (context: SinkContext) => Promise<AudioSink>;
