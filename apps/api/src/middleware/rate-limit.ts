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

export function createPublicShareRateLimiter(
  options: AuthRateLimitOptions = {},
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs ?? 60 * 1000,
    limit: options.max ?? (config.isTest ? 1000 : 60),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many share link requests. Please try again shortly.',
      },
    },
  });
}

export function createUploadAbuseRateLimiter(
  options: AuthRateLimitOptions = {},
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1000,
    limit: options.max ?? (config.isTest ? 1000 : 60),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: {
        code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
        message: 'Too many upload requests. Please slow down and try again shortly.',
      },
    },
  });
}
