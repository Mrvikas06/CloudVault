import crypto from 'node:crypto';
import {
  type AuthResponse,
  type LoginInput,
  type RegisterInput,
  type User,
} from '@cloudvault/shared';
import { config } from '../../config/index.js';
import { signAccessToken } from '../../lib/jwt.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { AppError } from '../../middleware/error-handler.js';
import { type TotpService } from '../security/totp.service.js';
import { toPublicUser, type UserRepository } from '../users/user.repository.js';
import { type RefreshTokenRepository } from './auth.repository.js';

export interface AuthServiceDeps {
  userRepo: UserRepository;
  refreshRepo: RefreshTokenRepository;
  totpService?: TotpService;
}

export interface AuthSessionResult extends AuthResponse {
  refreshToken: string;
}

function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function createAuthService({ userRepo, refreshRepo, totpService }: AuthServiceDeps) {
  async function issueSession(
    userId: string,
    email: string,
    familyId: string = crypto.randomUUID(),
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const refreshToken = crypto.randomBytes(48).toString('base64url');
    const tokenHash = hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + config.auth.refreshTokenTtlDays * 24 * 60 * 60 * 1000);

    await refreshRepo.create({
      userId,
      tokenHash,
      familyId,
      expiresAt,
    });

    const accessToken = signAccessToken({ sub: userId, email });
    return { accessToken, refreshToken };
  }

  return {
    async register(input: RegisterInput): Promise<AuthSessionResult> {
      const existing = await userRepo.findByEmail(input.email);
      if (existing) {
        throw new AppError(
          409,
          'EMAIL_ALREADY_EXISTS',
          'An account with this email already exists',
        );
      }

      const passwordHash = await hashPassword(input.password);
      const created = await userRepo.create({
        email: input.email,
        name: input.name,
        passwordHash,
      });

      const user = toPublicUser(created);
      const tokens = await issueSession(user.id, user.email);
      return { user, ...tokens };
    },

    async login(input: LoginInput): Promise<AuthSessionResult> {
      const record = await userRepo.findByEmail(input.email);
      if (!record) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      const valid = await verifyPassword(input.password, record.passwordHash);
      if (!valid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }

      if (totpService) {
        const totpStatus = await totpService.getStatus(record.id);
        if (totpStatus.enabled) {
          if (!input.totpCode) {
            throw new AppError(403, 'TOTP_REQUIRED', 'Two-factor authentication code required');
          }
          const verified = await totpService.verifyChallenge(record.id, input.totpCode);
          if (!verified) {
            throw new AppError(401, 'INVALID_TOTP_CODE', 'Invalid two-factor code');
          }
        }
      }

      const user = toPublicUser(record);
      const tokens = await issueSession(user.id, user.email);
      return { user, ...tokens };
    },

    async refresh(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
      if (!rawRefreshToken) {
        throw new AppError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token is missing');
      }

      const tokenHash = hashRefreshToken(rawRefreshToken);
      const existing = await refreshRepo.findByTokenHash(tokenHash);
      if (!existing) {
        throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token');
      }

      if (existing.revokedAt !== null) {
        await refreshRepo.revokeFamily(existing.familyId);
        throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Refresh token has already been used');
      }

      if (existing.expiresAt <= new Date()) {
        await refreshRepo.revokeById(existing.id);
        throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired');
      }

      await refreshRepo.revokeById(existing.id);

      const userRecord = await userRepo.findById(existing.userId);
      if (!userRecord) {
        throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'User account not found');
      }

      const user = toPublicUser(userRecord);
      const tokens = await issueSession(user.id, user.email, existing.familyId);
      return { user, ...tokens };
    },

    async logout(rawRefreshToken: string | undefined): Promise<void> {
      if (!rawRefreshToken) return;
      const tokenHash = hashRefreshToken(rawRefreshToken);
      await refreshRepo.revokeByTokenHash(tokenHash);
    },

    async getCurrentUser(userId: string): Promise<User> {
      const record = await userRepo.findById(userId);
      if (!record) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
      }
      return toPublicUser(record);
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
