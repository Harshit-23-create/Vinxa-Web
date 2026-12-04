import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`));
};

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    return new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return new AppError(400, 'VALIDATION_ERROR', 'Data validation failed', Object.keys(error.errors));
  }
  if (error instanceof mongoose.Error.CastError) {
    return new AppError(400, 'INVALID_VALUE', `Invalid value for ${error.path}`);
  }
  const raw = error as { code?: unknown; type?: unknown; status?: unknown };
  if (raw?.code === 11000) return new AppError(409, 'DUPLICATE_RESOURCE', 'Resource already exists');
  if (raw?.type === 'entity.parse.failed') return new AppError(400, 'INVALID_JSON', 'Malformed JSON body');
  if (raw?.type === 'entity.too.large') return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  if (typeof raw?.status === 'number' && raw.status >= 400 && raw.status < 500) {
    return new AppError(raw.status, 'BAD_REQUEST', 'Invalid request');
  }
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  const appError = toAppError(error);
  if (appError.statusCode >= 500) logger.error('Request failed', { method: req.method, path: req.path, error });
  if (res.headersSent) return next(error);
  res.status(appError.statusCode).json({
    error: { code: appError.code, message: appError.message, details: appError.details },
  });
};
