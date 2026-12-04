import type { IncomingMessage } from 'node:http';
import { authenticateToken } from '../services/auth.service';
import {
  getOwnedMeeting,
  markMeetingInterrupted,
  pauseRecording,
  resumeRecording,
} from '../services/meeting.service';
import { AppError } from '../utils/errors';
import { runAudioSession } from './audioSession';
import { CLOSE, TOKEN_PROTOCOL_PREFIX, type SinkFactory } from './protocol';
import type { WebSocketHandlers } from './server';

function readToken(request: IncomingMessage) {
  const offered = request.headers['sec-websocket-protocol']?.split(',').map((item) => item.trim()) ?? [];
  const fromProtocol = offered.find((item) => item.startsWith(TOKEN_PROTOCOL_PREFIX))?.slice(TOKEN_PROTOCOL_PREFIX.length);
  return fromProtocol ?? /^Bearer ([^\s]+)$/i.exec(request.headers.authorization ?? '')?.[1];
}

async function checkAccess(token: string, meetingId: string, allowPaused = false) {
  const auth = await authenticateToken(token);
  const meeting = await getOwnedMeeting(meetingId, auth.userId);
  const allowed = meeting.status === 'recording' || (allowPaused && meeting.status === 'paused');
  if (!allowed || !meeting.consentConfirmedAt) {
    throw new AppError(409, 'MEETING_NOT_RECORDING', 'Start recording before streaming audio');
  }
  return { auth, meeting };
}

export function createMeetingGateway(createSink?: SinkFactory): WebSocketHandlers {
  return {
    async authorize({ request, meetingId }) {
      const token = readToken(request);
      if (!token) throw new AppError(401, 'AUTH_REQUIRED', 'Authentication required');
      const { auth, meeting } = await checkAccess(token, meetingId, false);

      const revalidate = async () => {
        try {
          await checkAccess(token, meetingId, true);
          return null;
        } catch (error) {
          if (!(error instanceof AppError)) throw error;
          const code = error.statusCode === 401 ? CLOSE.SESSION_ENDED : CLOSE.NOT_RECORDING;
          return { code, reason: error.code };
        }
      };

      return {
        ...auth,
        recordingMode: meeting.recordingMode,
        language: meeting.language,
        activeDurationMs: meeting.activeDurationMs ?? 0,
        audioSources: meeting.audioSources
          ? {
              mic: {
                active: Boolean(meeting.audioSources.mic?.active),
                muted: Boolean(meeting.audioSources.mic?.muted),
              },
              tab: {
                active: Boolean(meeting.audioSources.tab?.active),
                muted: Boolean(meeting.audioSources.tab?.muted),
              },
            }
          : undefined,
        revalidate,
      };
    },
    onConnection(socket, context) {
      runAudioSession(socket, {
        ...context,
        createSink,
        onPauseRequested: async () => {
          const paused = await pauseRecording(context.meetingId, context.userId);
          return paused.durationMs;
        },
        onResumeRequested: async () => {
          const resumed = await resumeRecording(context.meetingId, context.userId);
          return resumed.activeDurationMs ?? 0;
        },
        onUnexpectedDisconnect: async (reason) => {
          await markMeetingInterrupted(context.meetingId, context.userId, reason);
        },
      });
    },
  };
}
