import { createServer } from 'node:http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { markShuttingDown } from './controllers/health.controller';
import { recoverInterruptedOnStartup } from './services/meeting.service';
import { createDeepgramSinkFactory } from './services/transcription.service';
import { logger } from './utils/logger';
import { createMeetingGateway } from './websocket/gateway';
import { CLOSE } from './websocket/protocol';
import { endAllStreams } from './websocket/registry';
import { attachWebSocketServer } from './websocket/server';

const SHUTDOWN_TIMEOUT_MS = 20_000;

async function main() {
  await connectDatabase();
  await recoverInterruptedOnStartup();

  const server = createServer(createApp());
  const sockets = attachWebSocketServer(server, createMeetingGateway(createDeepgramSinkFactory()));

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(env.PORT, () => {
      server.off('error', reject);
      resolve();
    });
  });
  logger.info('Server listening', { port: env.PORT, environment: env.NODE_ENV });

  let shuttingDown = false;
  async function shutdown(reason: string, exitCode: number) {
    if (shuttingDown) return;
    shuttingDown = true;
    markShuttingDown();
    logger.info('Shutting down', { reason });
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
    try {
      const closed = new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
      await endAllStreams(CLOSE.GOING_AWAY, 'Server shutting down');
      await sockets.close();
      await closed;
      await disconnectDatabase();
      process.exit(exitCode);
    } catch (error) {
      logger.error('Shutdown failed', { error });
      process.exit(1);
    }
  }

  process.on('SIGINT', () => void shutdown('SIGINT', 0));
  process.on('SIGTERM', () => void shutdown('SIGTERM', 0));
  process.on('unhandledRejection', (error) => {
    logger.error('Unhandled rejection', { error });
    void shutdown('unhandledRejection', 1);
  });
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', { error });
    void shutdown('uncaughtException', 1);
  });
}

main().catch((error) => {
  logger.error('Startup failed', { error });
  process.exit(1);
});
