import { WebSocket, type RawData } from 'ws';
import { env } from '../config/env';
import type { RecordingMode } from '../models/Meeting';
import type { AudioSource } from '../models/RecordingSession';
import { createHighlight } from '../services/highlight.service';
import { updateAudioSources } from '../services/meeting.service';
import { logger } from '../utils/logger';
import {
  AUDIO_FORMAT,
  BYTES_PER_SECOND,
  CLOSE,
  MAX_CONTROL_BYTES,
  MAX_FRAME_BYTES,
  clientMessageSchema,
  parseBinaryAudioFrame,
  type AudioSink,
  type SinkFactory,
} from './protocol';
import { registerStream } from './registry';

const START_TIMEOUT_MS = 15_000;
const IDLE_TIMEOUT_MS = 60_000;
const REVALIDATE_MS = 30_000;
const FINALIZE_TIMEOUT_MS = 10_000;
const SOFT_BUFFER_BYTES = 256 * 1024;
const HARD_BUFFER_BYTES = 1024 * 1024;
// Allows 10 s of catch-up audio, refilled at 1.5x real time.
const BURST_BYTES = BYTES_PER_SECOND * 10;
const REFILL_BYTES_PER_MS = (BYTES_PER_SECOND * 1.5) / 1000;

export interface AudioSessionOptions {
  meetingId: string;
  userId: string;
  sessionId: string;
  recordingMode?: RecordingMode;
  language?: string;
  activeDurationMs?: number;
  audioSources?: { mic: { active: boolean; muted: boolean }; tab: { active: boolean; muted: boolean } };
  /** Resolves to a close reason when the connection is no longer allowed. */
  revalidate: () => Promise<{ code: number; reason: string } | null>;
  onPauseRequested?: () => Promise<number>;
  onResumeRequested?: () => Promise<number>;
  onUnexpectedDisconnect?: (reason: string) => Promise<void>;
  createSink?: SinkFactory;
}

type State = 'ready' | 'starting' | 'streaming' | 'paused' | 'ending';

interface SourceTracker {
  receivedBytes: number;
  receivedFrames: number;
  lastSeq: number;
  gaps: { fromSeq: number; toSeq: number; atMs: number; reason: string }[];
}

export function runAudioSession(socket: WebSocket, options: AudioSessionOptions) {
  const { meetingId, userId, sessionId } = options;
  let state: State = 'ready';
  let framing: 'raw' | 'framed' = 'raw';
  let activeSources: AudioSource[] = [options.recordingMode ?? 'mic'];
  const sinks = new Map<AudioSource, AudioSink>();
  let sinkPromises: Promise<AudioSink>[] = [];
  const trackers = new Map<AudioSource, SourceTracker>();
  const sourceState = {
    mic: { active: options.audioSources?.mic?.active ?? true, muted: options.audioSources?.mic?.muted ?? false },
    tab: { active: options.audioSources?.tab?.active ?? false, muted: options.audioSources?.tab?.muted ?? false },
  };

  let baseActiveDurationMs = options.activeDurationMs ?? 0;
  let segmentStartedAtMs = Date.now();
  let ending: Promise<void> | undefined;
  let totalReceivedBytes = 0;
  let allowance = BURST_BYTES;
  let refilledAt = Date.now();
  let pressured = false;
  let timer: NodeJS.Timeout | undefined;
  let cleanCloseInitiated = false;

  const currentTimelineMs = () => {
    if (state === 'streaming' || state === 'starting') {
      return baseActiveDurationMs + Math.max(0, Date.now() - segmentStartedAtMs);
    }
    return baseActiveDurationMs;
  };

  const getTracker = (source: AudioSource): SourceTracker => {
    let tracker = trackers.get(source);
    if (!tracker) {
      tracker = { receivedBytes: 0, receivedFrames: 0, lastSeq: -1, gaps: [] };
      trackers.set(source, tracker);
    }
    return tracker;
  };

  const send = (event: { type: string; [key: string]: unknown }) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (socket.bufferedAmount > HARD_BUFFER_BYTES) return socket.terminate();
    socket.send(JSON.stringify(event));
  };

  const armTimer = (ms: number, reason: string) => {
    clearTimeout(timer);
    timer = setTimeout(() => fatal('TIMEOUT', reason, CLOSE.POLICY), ms);
  };

  async function finalizeSinks(finalStatus: 'finalized' | 'paused' | 'interrupted') {
    if (!sinkPromises.length) return;
    let deadline: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        Promise.all(
          sinkPromises.map((p) =>
            p.then((active) => {
              const tracker = getTracker(active.source);
              active.recordProgress(tracker);
              return active.finish(finalStatus);
            }),
          ),
        ),
        new Promise<never>((_resolve, reject) => {
          deadline = setTimeout(() => reject(new Error('Finalization timed out')), FINALIZE_TIMEOUT_MS);
        }),
      ]);
    } catch (error) {
      logger.error('Audio finalization failed', { meetingId, error });
      send({ type: 'error', code: 'FINALIZATION_FAILED', message: 'Some audio may not have been processed', fatal: true });
      await Promise.allSettled(sinkPromises.map((p) => p.then((active) => active.abort('interrupted'))));
    } finally {
      clearTimeout(deadline);
      sinks.clear();
      sinkPromises = [];
    }
  }

  function end(code: number, reason: string): Promise<void> {
    ending ??= (async () => {
      cleanCloseInitiated = true;
      const wasStarted = state === 'starting' || state === 'streaming' || state === 'paused';
      state = 'ending';
      clearTimeout(timer);
      clearInterval(revalidation);
      await finalizeSinks(code === CLOSE.NORMAL ? 'finalized' : 'interrupted');
      if (wasStarted) {
        send({
          type: 'audio.stopped',
          receivedBytes: totalReceivedBytes,
          audioMs: Math.round((totalReceivedBytes / BYTES_PER_SECOND) * 1000),
        });
      }
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close(code, reason);
      }
      unregister();
    })();
    return ending;
  }

  function fatal(errorCode: string, message: string, closeCode: number) {
    if (state === 'ending') return;
    send({ type: 'error', code: errorCode, message, fatal: true });
    void end(closeCode, errorCode);
  }

  async function openSinks(requestedSources: AudioSource[]) {
    if (!options.createSink) return;
    const timelineOffsetMs = currentTimelineMs();
    const promises = requestedSources.map((source) =>
      options.createSink!({
        meetingId,
        userId,
        source,
        language: options.language || env.DEEPGRAM_LANGUAGE,
        timelineOffsetMs,
        emit: send,
        fail: (error) => {
          logger.error('Audio sink failed', { meetingId, source, error });
          fatal('STREAM_FAILED', 'Audio processing failed, reconnect to resume', CLOSE.INTERNAL);
        },
      }),
    );
    sinkPromises = promises;
    const created = await Promise.all(promises);
    if (state !== 'starting') {
      await Promise.allSettled(created.map((s) => s.abort('interrupted')));
      return;
    }
    for (const createdSink of created) {
      sinks.set(createdSink.source, createdSink);
    }
  }

  async function start(requestedSources?: AudioSource[], requestedFraming?: 'raw' | 'framed') {
    state = 'starting';
    framing = requestedFraming ?? 'raw';
    if (requestedSources?.length) {
      activeSources = [...new Set(requestedSources)];
    } else if (options.recordingMode === 'combined' && framing === 'framed') {
      activeSources = ['mic', 'tab'];
    } else {
      activeSources = [options.recordingMode ?? 'mic'];
    }
    clearTimeout(timer);
    segmentStartedAtMs = Date.now();
    try {
      await openSinks(activeSources);
    } catch (error) {
      sinkPromises = [];
      sinks.clear();
      logger.error('Audio sink could not start', { meetingId, error });
      return fatal('STREAM_UNAVAILABLE', 'Audio processing is unavailable, try again', CLOSE.INTERNAL);
    }
    if (state !== 'starting') return;
    state = 'streaming';
    refilledAt = Date.now();
    armTimer(IDLE_TIMEOUT_MS, 'No audio received');
    send({
      type: 'audio.started',
      transcription: sinks.size > 0,
      framing,
      sources: activeSources,
      streamNumbers: [...sinks.values()].map((s) => ({ source: s.source, streamNumber: s.streamNumber })),
      timelineOffsetMs: baseActiveDurationMs,
    });
  }

  async function pauseSession(notifyApi = true) {
    if (state !== 'streaming' && state !== 'starting') return;
    state = 'paused';
    clearTimeout(timer);
    await finalizeSinks('paused');
    if (notifyApi && options.onPauseRequested) {
      try {
        baseActiveDurationMs = await options.onPauseRequested();
      } catch (error) {
        logger.warn('Failed to persist meeting pause via WS', { meetingId, error });
      }
    } else {
      baseActiveDurationMs = currentTimelineMs();
    }
    send({ type: 'audio.paused', activeDurationMs: baseActiveDurationMs });
  }

  async function resumeSession() {
    if (state !== 'paused') {
      return fatal('NOT_PAUSED', 'Stream is not paused', CLOSE.POLICY);
    }
    state = 'starting';
    if (options.onResumeRequested) {
      try {
        baseActiveDurationMs = await options.onResumeRequested();
      } catch (error) {
        logger.error('Failed to resume meeting via WS', { meetingId, error });
        return fatal('RESUME_FAILED', 'Could not resume meeting recording', CLOSE.INTERNAL);
      }
    }
    segmentStartedAtMs = Date.now();
    try {
      await openSinks(activeSources);
    } catch (error) {
      sinkPromises = [];
      sinks.clear();
      logger.error('Audio sink could not resume', { meetingId, error });
      return fatal('STREAM_UNAVAILABLE', 'Audio processing is unavailable, try again', CLOSE.INTERNAL);
    }
    if (state !== 'starting') return;
    state = 'streaming';
    refilledAt = Date.now();
    armTimer(IDLE_TIMEOUT_MS, 'No audio received');
    send({
      type: 'audio.resumed',
      activeDurationMs: baseActiveDurationMs,
      timelineOffsetMs: baseActiveDurationMs,
      streamNumbers: [...sinks.values()].map((s) => ({ source: s.source, streamNumber: s.streamNumber })),
    });
  }

  function onAudio(buffer: Buffer) {
    if (state !== 'streaming') {
      return fatal('NOT_STREAMING', 'Wait for audio.started before sending audio', CLOSE.POLICY);
    }
    let parsed;
    try {
      parsed = parseBinaryAudioFrame(buffer, framing);
    } catch (error) {
      return fatal('INVALID_FRAME', (error as Error).message, CLOSE.POLICY);
    }

    const frame = parsed.pcm;
    if (!frame.length || frame.length > MAX_FRAME_BYTES || frame.length % 2 !== 0) {
      return fatal('INVALID_FRAME', `Frames must be 16-bit PCM of 2 to ${MAX_FRAME_BYTES} bytes`, CLOSE.POLICY);
    }

    if (currentTimelineMs() > env.MAX_RECORDING_DURATION_MS) {
      return fatal('MAX_DURATION_EXCEEDED', 'Maximum recording duration reached', CLOSE.POLICY);
    }

    const targetSource: AudioSource = parsed.source ?? activeSources[0] ?? 'combined';
    const tracker = getTracker(targetSource);

    if (parsed.framed && parsed.seq !== null) {
      if (parsed.seq <= tracker.lastSeq) {
        send({
          type: 'audio.ack',
          source: targetSource,
          seq: parsed.seq,
          duplicate: true,
          receivedBytes: totalReceivedBytes,
          audioMs: Math.round((totalReceivedBytes / BYTES_PER_SECOND) * 1000),
        });
        return;
      }
      if (tracker.lastSeq >= 0 && parsed.seq > tracker.lastSeq + 1) {
        const gap = {
          fromSeq: tracker.lastSeq + 1,
          toSeq: parsed.seq - 1,
          atMs: currentTimelineMs(),
          reason: 'sequence_gap',
        };
        tracker.gaps.push(gap);
        send({
          type: 'audio.gap',
          source: targetSource,
          fromSeq: gap.fromSeq,
          toSeq: gap.toSeq,
          missingFrames: gap.toSeq - gap.fromSeq + 1,
          atMs: gap.atMs,
        });
      }
      tracker.lastSeq = parsed.seq;
    }

    const now = Date.now();
    allowance = Math.min(BURST_BYTES, allowance + (now - refilledAt) * REFILL_BYTES_PER_MS) - frame.length;
    refilledAt = now;
    if (allowance < 0) return fatal('AUDIO_TOO_FAST', 'Audio is arriving much faster than real time', CLOSE.POLICY);

    totalReceivedBytes += frame.length;
    tracker.receivedBytes += frame.length;
    tracker.receivedFrames += 1;
    armTimer(IDLE_TIMEOUT_MS, 'No audio received');

    const muted =
      (targetSource === 'mic' && sourceState.mic.muted) ||
      (targetSource === 'tab' && sourceState.tab.muted);

    const targetSink = sinks.get(targetSource) ?? sinks.values().next().value;
    if (targetSink && !muted) {
      targetSink.recordProgress(tracker);
      try {
        targetSink.write(frame);
      } catch (error) {
        logger.error('Audio write failed', { meetingId, source: targetSource, error });
        return fatal('STREAM_FAILED', 'Audio processing failed, reconnect to resume', CLOSE.INTERNAL);
      }
      const buffered = targetSink.bufferedBytes();
      if (buffered > HARD_BUFFER_BYTES) return fatal('BACKPRESSURE', 'Audio processing cannot keep up', CLOSE.OVERLOADED);
      if (buffered > SOFT_BUFFER_BYTES && !pressured) send({ type: 'audio.backpressure', bufferedBytes: buffered });
      pressured = buffered > SOFT_BUFFER_BYTES;
    }

    if (parsed.framed && parsed.seq !== null) {
      send({
        type: 'audio.ack',
        source: targetSource,
        seq: parsed.seq,
        duplicate: false,
        receivedBytes: totalReceivedBytes,
        audioMs: Math.round((totalReceivedBytes / BYTES_PER_SECOND) * 1000),
      });
    }
  }

  async function onControl(data: Buffer) {
    let message;
    try {
      if (data.length > MAX_CONTROL_BYTES) throw new Error('too large');
      message = clientMessageSchema.parse(JSON.parse(data.toString('utf8')));
    } catch {
      return fatal('INVALID_MESSAGE', 'Unrecognised message or unsupported audio format', CLOSE.POLICY);
    }
    if (message.type === 'ping') {
      send({ type: 'pong', serverTimeMs: Date.now() });
      return;
    }
    if (message.type === 'audio.stop') {
      cleanCloseInitiated = true;
      return void end(CLOSE.NORMAL, 'Audio stopped');
    }
    if (message.type === 'audio.pause') {
      return void pauseSession(true);
    }
    if (message.type === 'audio.resume') {
      return void resumeSession();
    }
    if (message.type === 'source.state') {
      const target = sourceState[message.source];
      if (message.muted !== undefined) target.muted = message.muted;
      if (message.active !== undefined) target.active = message.active;
      try {
        await updateAudioSources(meetingId, userId, {
          source: message.source,
          muted: message.muted,
          active: message.active,
        });
      } catch (error) {
        logger.warn('Failed to persist source state', { meetingId, error });
      }
      send({ type: 'source.updated', source: message.source, ...target });
      return;
    }
    if (message.type === 'highlight.add') {
      try {
        const result = await createHighlight(meetingId, userId, {
          timestampMs: message.timestampMs ?? currentTimelineMs(),
          title: message.title,
          note: message.note,
          segmentId: message.segmentId,
        });
        send({ type: 'highlight.created', highlight: result.highlight });
      } catch (error) {
        send({
          type: 'error',
          code: 'HIGHLIGHT_FAILED',
          message: error instanceof Error ? error.message : 'Failed to create highlight',
          fatal: false,
        });
      }
      return;
    }
    if (state !== 'ready') return fatal('ALREADY_STARTED', 'Audio stream already started', CLOSE.POLICY);
    void start(message.sources, message.framing);
  }

  async function checkAccess() {
    try {
      const denial = await options.revalidate();
      if (denial) {
        cleanCloseInitiated = true;
        await end(denial.code, denial.reason);
      }
    } catch (error) {
      logger.warn('Access revalidation failed', { meetingId, error });
    }
  }

  const unregister = registerStream(
    {
      meetingId,
      sessionId,
      userId,
      end: (code, reason) => {
        cleanCloseInitiated = true;
        return end(code, reason);
      },
      pause: () => pauseSession(false),
      emit: send,
    },
    CLOSE.SUPERSEDED,
  );
  const revalidation = setInterval(() => void checkAccess(), REVALIDATE_MS);

  socket.on('message', (data: RawData, isBinary: boolean) => {
    if (state === 'ending') return;
    const buffer = data as Buffer;
    if (isBinary) onAudio(buffer);
    else void onControl(buffer);
  });

  socket.on('close', (code) => {
    const unexpected = !cleanCloseInitiated && state !== 'ending' && state !== 'paused';
    if (unexpected && options.onUnexpectedDisconnect) {
      void options.onUnexpectedDisconnect(`WebSocket closed unexpectedly (${code})`).catch(() => undefined);
    }
    void end(CLOSE.NORMAL, 'Client disconnected');
  });

  armTimer(START_TIMEOUT_MS, 'audio.start not received');
  send({
    type: 'session.ready',
    meetingId,
    format: AUDIO_FORMAT,
    maxFrameBytes: MAX_FRAME_BYTES,
    recordingMode: options.recordingMode ?? 'mic',
    language: options.language ?? env.DEEPGRAM_LANGUAGE,
    activeDurationMs: baseActiveDurationMs,
    framingSupported: ['raw', 'framed'],
  });
  // Covers a stop or logout that happened while the upgrade was in progress.
  void checkAccess();
}
