import { STATUS_CODES, type IncomingMessage, type Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import type { AudioSessionOptions } from './audioSession';
import { SUBPROTOCOL } from './protocol';

const HEARTBEAT_MS = 30_000;
const MAX_PAYLOAD_BYTES = 64 * 1024;
const MEETING_PATH = /^\/ws\/meetings\/([a-f\d]{24})$/i;

export interface MeetingUpgrade {
  request: IncomingMessage;
  meetingId: string;
}

type Authorization = Pick<
  AudioSessionOptions,
  'userId' | 'sessionId' | 'revalidate' | 'recordingMode' | 'language' | 'activeDurationMs' | 'audioSources'
>;

export interface WebSocketHandlers {
  authorize: (upgrade: MeetingUpgrade) => Promise<Authorization>;
  onConnection: (socket: WebSocket, context: Authorization & { meetingId: string }) => void;
}

function reject(socket: Duplex, status: number) {
  socket.end(`HTTP/1.1 ${status} ${STATUS_CODES[status]}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

export function attachWebSocketServer(server: Server, handlers?: WebSocketHandlers) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
    // Never echo the token-bearing subprotocol back to the client.
    handleProtocols: (protocols) => (protocols.has(SUBPROTOCOL) ? SUBPROTOCOL : false),
  });
  const alive = new WeakSet<WebSocket>();

  server.on('upgrade', async (request, socket, head) => {
    socket.on('error', (error) => logger.warn('Upgrade socket error', { error }));
    try {
      const { pathname } = new URL(request.url ?? '/', 'http://localhost');
      const meetingId = MEETING_PATH.exec(pathname)?.[1];
      if (!meetingId) return reject(socket, 404);

      const { origin } = request.headers;
      if (origin && !env.CLIENT_ORIGIN.includes(origin)) return reject(socket, 403);

      // Without an authorizer every connection is refused.
      if (!handlers) return reject(socket, 503);

      const authorization = await handlers.authorize({ request, meetingId });
      if (socket.destroyed) return;

      wss.handleUpgrade(request, socket, head, (ws) => {
        alive.add(ws);
        ws.on('pong', () => alive.add(ws));
        ws.on('error', (error) => logger.warn('WebSocket error', { meetingId, error }));
        handlers.onConnection(ws, { ...authorization, meetingId });
      });
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode ?? 500;
      if (status >= 500) logger.error('WebSocket upgrade failed', { error });
      reject(socket, status);
    }
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) {
        ws.terminate();
        continue;
      }
      alive.delete(ws);
      ws.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  return {
    async close() {
      clearInterval(heartbeat);
      for (const ws of wss.clients) ws.close(1001, 'Server shutting down');
      const force = setTimeout(() => wss.clients.forEach((ws) => ws.terminate()), 3_000);
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      clearTimeout(force);
    },
  };
}
