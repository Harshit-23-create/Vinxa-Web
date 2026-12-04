import { DeepgramClient } from '@deepgram/sdk';
import { setTimeout as delay } from 'node:timers/promises';
import { env } from '../config/env';
import { Meeting } from '../models/Meeting';
import { RecordingSession, type AudioSource } from '../models/RecordingSession';
import { TranscriptSegment } from '../models/TranscriptSegment';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { AUDIO_FORMAT, type SinkContext, type SinkFactory } from '../websocket/protocol';
import { recordSpeakerObservation } from './speaker.service';
import { saveSegment, type NewSegment } from './transcript.service';

const CONNECT_TIMEOUT_S = 8;
const CLOSE_TIMEOUT_MS = 7_000;
// Deepgram drops a stream after about 10 s without audio or a KeepAlive.
const KEEPALIVE_MS = 4_000;
const SAVE_ATTEMPTS = 3;

interface DeepgramWord {
  word: string;
  punctuated_word?: string;
  start: number;
  end: number;
  confidence: number;
  speaker?: number;
}

// Splits one result into runs of consecutive words by the same speaker.
export function toSegments(
  words: DeepgramWord[],
  streamNumber: number,
  offsetMs: number,
  source: AudioSource = 'combined',
): NewSegment[] {
  const runs: DeepgramWord[][] = [];
  for (const word of words) {
    const run = runs.at(-1);
    if (run && run[0].speaker === word.speaker) run.push(word);
    else runs.push([word]);
  }
  const toMs = (seconds: number) => Math.max(0, offsetMs + Math.round(seconds * 1000));
  return runs.map((run) => ({
    streamNumber,
    source,
    speaker: run[0].speaker ?? null,
    text: run.map((word) => word.punctuated_word ?? word.word).join(' '),
    startMs: toMs(run[0].start),
    endMs: toMs(run[run.length - 1].end),
    confidence: run.reduce((sum, word) => sum + word.confidence, 0) / run.length,
    words: run.map((word) => ({
      text: word.punctuated_word ?? word.word,
      startMs: toMs(word.start),
      endMs: toMs(word.end),
      confidence: word.confidence,
    })),
  }));
}

async function openStream(meetingId: string, ownerId: string) {
  const meeting = await Meeting.findOneAndUpdate(
    { _id: meetingId, ownerId, status: 'recording' },
    { $inc: { streamCount: 1 } },
    { returnDocument: 'after' },
  );
  if (!meeting?.startedAt) throw new AppError(409, 'MEETING_NOT_RECORDING', 'Meeting is not recording');
  return {
    streamNumber: meeting.streamCount,
    startedAt: meeting.startedAt,
    activeDurationMs: meeting.activeDurationMs ?? 0,
    language: meeting.language || env.DEEPGRAM_LANGUAGE,
  };
}

export function createDeepgramSinkFactory(
  clientOptions: ConstructorParameters<typeof DeepgramClient>[0] = { apiKey: env.DEEPGRAM_API_KEY },
): SinkFactory {
  const client = new DeepgramClient(clientOptions);

  return async ({ meetingId, userId, source, language, timelineOffsetMs, emit, fail }: SinkContext) => {
    const { streamNumber, activeDurationMs, language: meetingLanguage } = await openStream(meetingId, userId);

    const previous = await TranscriptSegment.findOne({ meetingId }).sort({ endMs: -1 }).select('endMs');
    const offsetMs = Math.max(timelineOffsetMs, activeDurationMs, previous?.endMs ?? 0, 0);

    const sessionDoc = await RecordingSession.create({
      meetingId,
      ownerId: userId,
      streamNumber,
      source,
      status: 'active',
      timelineOffsetMs: offsetMs,
    });

    const connection = await client.listen.v1.connect({
      model: env.DEEPGRAM_MODEL,
      language: language || meetingLanguage,
      encoding: AUDIO_FORMAT.encoding,
      sample_rate: AUDIO_FORMAT.sampleRate,
      channels: AUDIO_FORMAT.channels,
      interim_results: 'true',
      punctuate: 'true',
      smart_format: 'true',
      diarize: 'true',
      endpointing: 300,
      reconnectAttempts: 0,
      connectionTimeoutInSeconds: CONNECT_TIMEOUT_S,
      shouldReconnect: () => false,
    });

    let phase: 'open' | 'finishing' | 'done' = 'open';
    let lastAudioAt = Date.now();
    let audioBytesSent = 0;
    let progressStats: {
      receivedBytes: number;
      receivedFrames: number;
      lastSeq: number;
      gaps?: { fromSeq: number; toSeq: number; atMs: number; reason: string }[];
    } = { receivedBytes: 0, receivedFrames: 0, lastSeq: -1 };
    let summaryReceived = false;
    let ready = false;
    let saveError: unknown;
    let saves: Promise<void> = Promise.resolve();
    let keepAlive: NodeJS.Timeout | undefined;
    let onClosed = () => {};
    const closed = new Promise<void>((resolve) => (onClosed = resolve));

    function shutdown() {
      phase = 'done';
      clearInterval(keepAlive);
      connection.close();
    }

    function broken(error: Error) {
      // Failures during setup surface through waitForOpen instead.
      if (!ready || phase !== 'open') return;
      shutdown();
      void RecordingSession.updateOne(
        { _id: sessionDoc._id },
        {
          $set: {
            status: 'interrupted',
            endedAt: new Date(),
            failureReason: error.message.slice(0, 500),
            ...progressStats,
          },
        },
      ).catch(() => undefined);
      fail(error);
    }

    async function persist(segment: NewSegment, speechFinal: boolean) {
      for (let attempt = 1; ; attempt++) {
        try {
          const speakerResult = await recordSpeakerObservation({
            meetingId,
            ownerId: userId,
            streamNumber: segment.streamNumber,
            speakerNumber: segment.speaker,
            source,
            durationMs: Math.max(0, segment.endMs - segment.startMs),
          });
          const stored = await saveSegment(meetingId, {
            ...segment,
            speakerLabel: speakerResult?.speaker.label ?? null,
          });
          if (speakerResult?.isNew) {
            emit({ type: 'speaker.detected', speaker: speakerResult.speaker });
          }
          emit({ type: 'transcript.final', speechFinal, source, segment: stored });
          return;
        } catch (error) {
          if (attempt === SAVE_ATTEMPTS) throw error;
          await delay(attempt * 250);
        }
      }
    }

    connection.on('message', (message) => {
      if (message.type === 'Metadata') summaryReceived = true;
      if (message.type !== 'Results') return;
      const words = message.channel.alternatives[0]?.words ?? [];
      if (!words.length) return;
      const segments = toSegments(words, streamNumber, offsetMs, source);

      if (!message.is_final) {
        emit({
          type: 'transcript.interim',
          source,
          segments: segments.map(({ words: _words, ...segment }) => segment),
        });
        return;
      }
      // Saved one at a time so that events reach the client in spoken order.
      for (const segment of segments) {
        saves = saves
          .then(() => persist(segment, Boolean(message.speech_final)))
          .catch((error) => {
            saveError = error;
            logger.error('Transcript segment could not be saved', { meetingId, error });
            emit({
              type: 'error',
              code: 'TRANSCRIPT_SAVE_FAILED',
              message: 'Part of the transcript was not saved',
              fatal: false,
            });
          });
      }
    });
    connection.on('error', (error) => {
      logger.error('Deepgram stream error', { meetingId, statusCode: error.statusCode, message: error.message });
      broken(error);
    });
    connection.on('close', (event) => {
      onClosed();
      broken(new Error(`Deepgram closed the stream (${event.code} ${event.reason ?? ''})`));
    });

    try {
      connection.connect();
      await connection.waitForOpen();
      if (connection.readyState !== 1) throw new Error('connection closed during setup');
      ready = true;
    } catch (error) {
      shutdown();
      const reason = (error as { message?: string }).message ?? 'unknown error';
      await RecordingSession.updateOne(
        { _id: sessionDoc._id },
        { $set: { status: 'failed', endedAt: new Date(), failureReason: reason.slice(0, 500) } },
      ).catch(() => undefined);
      throw new Error(`Could not open Deepgram stream: ${reason}`);
    }

    keepAlive = setInterval(() => {
      if (phase !== 'open' || Date.now() - lastAudioAt < KEEPALIVE_MS) return;
      try {
        if (connection.readyState === 1) {
          connection.sendKeepAlive({ type: 'KeepAlive' });
        }
      } catch (error) {
        broken(error as Error);
      }
    }, KEEPALIVE_MS);

    return {
      streamNumber,
      source,
      write(chunk) {
        if (phase !== 'open') throw new Error('Deepgram stream is not open');
        lastAudioAt = Date.now();
        audioBytesSent += chunk.length;
        connection.sendMedia(chunk);
      },
      bufferedBytes: () => (phase === 'done' ? 0 : connection.socket.bufferedAmount),
      recordProgress(stats) {
        progressStats = stats;
      },
      async finish(finalStatus = 'finalized') {
        if (phase === 'open') {
          phase = 'finishing';
          clearInterval(keepAlive);
          const abortWait = new AbortController();
          try {
            if (connection.readyState === 1) {
              if (audioBytesSent > 0) {
                connection.sendFinalize({ type: 'Finalize' });
              }
              connection.sendCloseStream({ type: 'CloseStream' });
              await Promise.race([closed, delay(CLOSE_TIMEOUT_MS, undefined, { signal: abortWait.signal })]);
            }
          } finally {
            abortWait.abort();
            shutdown();
          }
          await saves;
          if (audioBytesSent > 0 && !summaryReceived) {
            logger.warn('Deepgram closed without metadata confirmation', { meetingId, streamNumber, audioBytesSent });
          }
        } else {
          await saves;
        }
        await RecordingSession.updateOne(
          { _id: sessionDoc._id },
          {
            $set: {
              status: finalStatus,
              endedAt: new Date(),
              ...progressStats,
            },
          },
        ).catch(() => undefined);
        if (saveError) throw saveError;
      },
      abort(abortStatus = 'interrupted') {
        shutdown();
        void RecordingSession.updateOne(
          { _id: sessionDoc._id },
          {
            $set: {
              status: abortStatus,
              endedAt: new Date(),
              ...progressStats,
            },
          },
        ).catch(() => undefined);
      },
    };
  };
}
