import type { RequestHandler } from 'express';
import { isDatabaseHealthy } from '../config/database';

let shuttingDown = false;

export function markShuttingDown() {
  shuttingDown = true;
}

export function resetShuttingDown() {
  shuttingDown = false;
}

export const getHealth: RequestHandler = async (_req, res) => {
  const healthy = await isDatabaseHealthy();
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    database: healthy ? 'up' : 'down',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

export const getReady: RequestHandler = async (_req, res) => {
  const dbHealthy = await isDatabaseHealthy();
  const ready = !shuttingDown && dbHealthy;
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'not_ready',
    shuttingDown,
    database: dbHealthy ? 'up' : 'down',
    timestamp: new Date().toISOString(),
  });
};
