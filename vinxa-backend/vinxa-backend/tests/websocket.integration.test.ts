import { createServer, type Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { clearTestDatabase, ensureTestEnv, setupTestDatabase, teardownTestDatabase } from './helpers/db';

ensureTestEnv();

import { createApp } from '../src/app';
import { Highlight } from '../src/models/Highlight';
import { Meeting } from '../src/models/Meeting';
import { TranscriptSegment } from '../src/models/TranscriptSegment';
import { recordSpeakerObservation } from '../src/services/speaker.service';
import { saveSegment } from '../src/services/transcript.service';
import { createMeetingGateway } from '../src/websocket/gateway';
import { FRAME_MAGIC, FRAME_VERSION, type SinkFactory } from '../src/websocket/protocol';
import { attachWebSocketServer } from '../src/websocket/server';

const app = createApp();

function makeFramedPacket(sourceCode: number, seq: number, pcmSize = 3200): Buffer {
  const header = Buffer.alloc(20);
  header.write(FRAME_MAGIC, 0, 'ascii');
  header.writeUInt8(FRAME_VERSION, 4);
  header.writeUInt8(sourceCode, 5);
  header.writeUInt16LE(0, 6);
  header.writeUInt32LE(seq, 8);
  header.writeDoubleLE(Date.now(), 12);
  return Buffer.concat([header, Buffer.alloc(pcmSize, seq % 127)]);
}

function createMockSinkFactory(writtenBySource: Map<string, number>): SinkFactory {
  let nextStream = 0;
  return async ({ meetingId, userId, source, timelineOffsetMs, emit }) => {
    const streamNumber = ++nextStream;
    let bytes = 0;
    let finalized = false;
    return {
      streamNumber,
      source,
      write(chunk) {
        bytes += chunk.length;
        writtenBySource.set(source, (writtenBySource.get(source) ?? 0) + chunk.length);
        emit({
          type: 'transcript.interim',
          source,
          segments: [{ streamNumber, speaker: 0, text: 'hello', startMs: timelineOffsetMs, endMs: timelineOffsetMs + 100, confidence: 0.9 }],
        });
      },
      bufferedBytes: () => 0,
      recordProgress() {},
      async finish() {
        if (finalized) return;
        finalized = true;
        if (bytes > 0) {
          const speakerRes = await recordSpeakerObservation({
            meetingId,
            ownerId: userId,
            streamNumber,
            speakerNumber: 0,
            source,
            durationMs: 500,
          });
          if (speakerRes?.isNew) emit({ type: 'speaker.detected', speaker: speakerRes.speaker });
          const saved = await saveSegment(meetingId, {
            streamNumber,
            source,
            speaker: 0,
            speakerLabel: speakerRes?.speaker.label ?? 'Speaker 1',
            text: `Transcribed ${source} audio (${bytes} bytes)`,
            startMs: timelineOffsetMs + streamNumber * 10,
            endMs: timelineOffsetMs + streamNumber * 10 + 500,
            confidence: 0.97,
            words: [],
          });
          emit({ type: 'transcript.final', speechFinal: true, source, segment: saved });
        }
      },
      abort() {},
    };
  };
}

describe('websocket live studio integration', () => {
  let server: Server;
  let port: number;
  let sockets: ReturnType<typeof attachWebSocketServer>;
  const writtenBySource = new Map<string, number>();

  beforeAll(async () => {
    await setupTestDatabase();
    server = createServer(app);
    sockets = attachWebSocketServer(server, createMeetingGateway(createMockSinkFactory(writtenBySource)));
    await new Promise<void>((resolve) => server.listen(0, () => resolve()));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected TCP port');
    port = address.port;
  }, 60_000);

  beforeEach(async () => {
    await clearTestDatabase();
    writtenBySource.clear();
  });

  afterAll(async () => {
    await sockets.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await teardownTestDatabase();
  });

  async function createStartedMeeting(recordingMode: 'mic' | 'tab' | 'combined' = 'mic') {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'WS User',
      email: `ws-${Date.now()}-${Math.random()}@example.com`,
      password: 'Password123!',
    });
    const token = reg.body.token as string;
    const created = await request(app)
      .post('/api/v1/meetings')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Live Session', recordingMode });
    const meetingId = created.body.meeting.id as string;
    await request(app)
      .post(`/api/v1/meetings/${meetingId}/start`)
      .set('Authorization', `Bearer ${token}`)
      .send({ consentConfirmed: true });
    return { token, meetingId };
  }

  it('rejects unauthenticated upgrades and wrong origins', async () => {
    const { meetingId } = await createStartedMeeting();
    await expect(
      new Promise((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/meetings/${meetingId}`, ['vinxa.v1']);
        ws.on('open', () => resolve('open'));
        ws.on('unexpected-response', (_req, res) => reject(new Error(`HTTP_${res.statusCode}`)));
        ws.on('error', reject);
      }),
    ).rejects.toThrow('HTTP_401');

    await expect(
      new Promise((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/meetings/${meetingId}`, ['vinxa.v1'], {
          origin: 'https://evil.example.com',
        });
        ws.on('open', () => resolve('open'));
        ws.on('unexpected-response', (_req, res) => reject(new Error(`HTTP_${res.statusCode}`)));
        ws.on('error', reject);
      }),
    ).rejects.toThrow('HTTP_403');
  });

  it('streams raw PCM audio, emits transcripts, and persists segments cleanly', async () => {
    const { token, meetingId } = await createStartedMeeting('mic');
    const events: Array<{ type: string; [key: string]: unknown }> = [];

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/meetings/${meetingId}`, ['vinxa.v1', `bearer.${token}`]);
      ws.on('error', reject);
      ws.on('message', (raw) => {
        const event = JSON.parse(raw.toString()) as { type: string; [key: string]: unknown };
        events.push(event);
        if (event.type === 'session.ready') {
          ws.send(JSON.stringify({ type: 'audio.start', format: { encoding: 'linear16', sampleRate: 16000, channels: 1 } }));
        } else if (event.type === 'audio.started') {
          ws.send(Buffer.alloc(3200, 7));
          ws.send(JSON.stringify({ type: 'audio.stop' }));
        }
      });
      ws.on('close', () => resolve());
    });

    expect(events.some((e) => e.type === 'transcript.interim')).toBe(true);
    expect(events.some((e) => e.type === 'transcript.final')).toBe(true);
    expect(events.some((e) => e.type === 'audio.stopped')).toBe(true);
    const segments = await TranscriptSegment.find({ meetingId });
    expect(segments).toHaveLength(1);
    expect(segments[0].text).toContain('3200 bytes');
  });

  it('supports framed dual-source streaming, dedup, gap detection, highlights, pause/resume, and disconnect interruption', async () => {
    const { token, meetingId } = await createStartedMeeting('combined');
    const events: Array<{ type: string; [key: string]: unknown }> = [];

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/meetings/${meetingId}`, ['vinxa.v1', `bearer.${token}`]);
      ws.on('error', reject);
      ws.on('message', async (raw) => {
        const event = JSON.parse(raw.toString()) as { type: string; [key: string]: unknown };
        events.push(event);

        if (event.type === 'session.ready') {
          ws.send(
            JSON.stringify({
              type: 'audio.start',
              format: { encoding: 'linear16', sampleRate: 16000, channels: 1 },
              framing: 'framed',
              sources: ['mic', 'tab'],
            }),
          );
        } else if (event.type === 'audio.started') {
          // mic seq 1
          ws.send(makeFramedPacket(1, 1, 3200));
          // duplicate mic seq 1 -> must NOT be forwarded to sink
          ws.send(makeFramedPacket(1, 1, 3200));
          // tab seq 1 then seq 3 -> gap at seq 2
          ws.send(makeFramedPacket(2, 1, 3200));
          ws.send(makeFramedPacket(2, 3, 3200));
          // live highlight
          ws.send(JSON.stringify({ type: 'highlight.add', note: 'Key pricing point' }));
          // pause then resume
          ws.send(JSON.stringify({ type: 'audio.pause' }));
        } else if (event.type === 'audio.paused') {
          ws.send(JSON.stringify({ type: 'audio.resume' }));
        } else if (event.type === 'audio.resumed') {
          ws.send(makeFramedPacket(1, 2, 1600));
          // Simulate abrupt network drop without audio.stop
          ws.terminate();
        }
      });
      ws.on('close', () => resolve());
    });

    // Wait for async onUnexpectedDisconnect handler
    await new Promise((r) => setTimeout(r, 150));

    expect(writtenBySource.get('mic')).toBe(4800); // 3200 + 1600 (duplicate dropped!)
    expect(writtenBySource.get('tab')).toBe(6400);
    expect(events.some((e) => e.type === 'audio.ack' && e.duplicate === true)).toBe(true);
    expect(events.some((e) => e.type === 'audio.gap' && e.fromSeq === 2 && e.toSeq === 2)).toBe(true);
    expect(events.some((e) => e.type === 'highlight.created')).toBe(true);

    const highlights = await Highlight.find({ meetingId });
    expect(highlights).toHaveLength(1);

    const meetingAfterDrop = await Meeting.findById(meetingId);
    expect(meetingAfterDrop?.status).toBe('interrupted');
  });
});
