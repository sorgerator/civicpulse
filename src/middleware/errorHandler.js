import { config } from '../config/env.js';
import { AppError, NotFoundError } from '../utils/errors.js';

/**
 * Handles unmatched API endpoints with a structured 404 response.
 */
export function notFoundHandler(req, _res, next) {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Centralized Express error handler translating domain and PostgreSQL errors
 * into a consistent JSON envelope without leaking internal stack traces.
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains malformed JSON',
        requestId: req.requestId,
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
        requestId: req.requestId,
      },
    });
  }

  // PostgreSQL error code mapping
  if (err?.code === '23505') {
    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'A record with that unique value already exists',
        requestId: req.requestId,
      },
    });
  }

  if (err?.code === '23503' || err?.code === '22P02') {
    return res.status(400).json({
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid identifier or reference',
        requestId: req.requestId,
      },
    });
  }

  if (config.nodeEnv !== 'test') {
    console.error(`[${req.requestId || 'no-id'}] Unhandled error:`, err);
  }

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: config.nodeEnv === 'production' ? 'Unexpected server error' : err.message,
      requestId: req.requestId,
    },
  });
}
