import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../../config/index.js';

export function generateShareToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashShareToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function getTokenPrefix(rawToken: string): string {
  return rawToken.slice(0, 8);
}

export function signShareUnlockToken(shareId: string): string {
  return jwt.sign({ shareId, scope: 'share-unlock' }, config.auth.jwtSecret, {
    expiresIn: '1h',
    issuer: 'cloudvault-api',
  });
}

export function verifyShareUnlockToken(token: string, expectedShareId: string): boolean {
  try {
    const decoded = jwt.verify(token, config.auth.jwtSecret, {
      issuer: 'cloudvault-api',
    });
    if (typeof decoded !== 'object' || decoded === null) return false;
    const payload = decoded as { shareId?: unknown; scope?: unknown };
    return payload.scope === 'share-unlock' && payload.shareId === expectedShareId;
  } catch {
    return false;
  }
}
