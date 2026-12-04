import express from 'express';
import { env } from './config/env';
import { getReady } from './controllers/health.controller';
import { errorHandler, notFound } from './middleware/errorHandler';
import { apiRateLimit, corsPolicy, securityHeaders } from './middleware/security';
import { apiRouter } from './routes';
import { healthRouter } from './routes/health.routes';

export function createApp() {
  const app = express();
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.use(securityHeaders);
  app.use('/health', healthRouter);
  app.get('/ready', getReady);
  app.use(corsPolicy);
  app.use('/api', apiRateLimit);
  app.use(express.json({ limit: '200kb' }));
  app.use('/api/v1', apiRouter);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
