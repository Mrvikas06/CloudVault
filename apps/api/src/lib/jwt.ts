import jwt, { type SignOptions } from 'jsonwebtoken';
import { config } from '../config/index.js';
import { AppError } from '../middleware/error-handler.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = {
    expiresIn: config.auth.accessTokenTtl as SignOptions['expiresIn'],
    issuer: 'cloudvault-api',
  };
  return jwt.sign(payload, config.auth.jwtSecret, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, config.auth.jwtSecret, {
      issuer: 'cloudvault-api',
    });

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      typeof (decoded as { email?: unknown }).email !== 'string'
    ) {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid access token');
    }

    return {
      sub: decoded.sub,
      email: (decoded as { email: string }).email,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired access token');
  }
}
