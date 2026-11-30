import crypto from 'node:crypto';
import { config } from '../config/env.js';

/**
 * Attaches an X-Request-Id header and emits structured JSON logs on completion.
 */
export function requestLogger(req, res, next) {
  const requestId = req.get('x-request-id') || crypto.randomUUID();
  const start = process.hrtime.bigint();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    if (config.nodeEnv === 'test') {
      return;
    }
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const entry = {
      timestamp: new Date().toISOString(),
      requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      userId: req.user?.id ?? null,
    };
    console.log(JSON.stringify(entry));
  });

  next();
}
