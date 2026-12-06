import rateLimit, { type RateLimitRequestHandler } from 'express-rate-limit';
import { config } from '../config/index.js';

export interface AuthRateLimitOptions {
  windowMs?: number;
  max?: number;
}

export function createAuthRateLimiter(options: AuthRateLimitOptions = {}): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs ?? config.rateLimit.windowMs,
    limit: options.max ?? (config.isTest ? 1000 : config.rateLimit.max),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many authentication attempts. Please try again later.',
      },
    },
  });
}
