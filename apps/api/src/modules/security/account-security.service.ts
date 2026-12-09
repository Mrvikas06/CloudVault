import crypto from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { config } from '../../config/index.js';
import { db } from '../../db/index.js';
import { emailVerificationTokens, passwordResetTokens } from '../../db/schema/security.js';
import { refreshTokens, users } from '../../db/schema/users.js';
import { hashPassword } from '../../lib/password.js';
import { AppError } from '../../middleware/error-handler.js';
import { type EmailService } from '../email/email.service.js';
import { type UserRepository } from '../users/user.repository.js';

export interface SecurityTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface AccountSecurityRepository {
  createVerificationToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findVerificationByHash(tokenHash: string): Promise<SecurityTokenRecord | null>;
  markVerificationUsed(id: string): Promise<void>;
  createPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findPasswordResetByHash(tokenHash: string): Promise<SecurityTokenRecord | null>;
  markPasswordResetUsed(id: string): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  revokeAllUserRefreshTokens(userId: string): Promise<void>;
}

export const drizzleAccountSecurityRepository: AccountSecurityRepository = {
  async createVerificationToken(userId, tokenHash, expiresAt) {
    await db.insert(emailVerificationTokens).values({ userId, tokenHash, expiresAt });
  },
  async findVerificationByHash(tokenHash) {
    const [row] = await db
      .select()
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, tokenHash))
      .limit(1);
    return row ?? null;
  },
  async markVerificationUsed(id) {
    await db
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(eq(emailVerificationTokens.id, id));
  },
  async createPasswordResetToken(userId, tokenHash, expiresAt) {
    await db.insert(passwordResetTokens).values({ userId, tokenHash, expiresAt });
  },
  async findPasswordResetByHash(tokenHash) {
    const [row] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .limit(1);
    return row ?? null;
  },
  async markPasswordResetUsed(id) {
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, id));
  },
  async updatePasswordHash(userId, passwordHash) {
    await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
  },
  async revokeAllUserRefreshTokens(userId) {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  },
};

export function hashSecurityToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export interface AccountSecurityServiceDeps {
  securityRepo: AccountSecurityRepository;
  userRepo: UserRepository;
  emailService: EmailService;
}

export function createAccountSecurityService({
  securityRepo,
  userRepo,
  emailService,
}: AccountSecurityServiceDeps) {
  return {
    async requestEmailVerification(userId: string): Promise<{ sent: true; token?: string }> {
      const user = await userRepo.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      const rawToken = crypto.randomBytes(32).toString('base64url');
      const tokenHash = hashSecurityToken(rawToken);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await securityRepo.createVerificationToken(user.id, tokenHash, expiresAt);
      const verifyUrl = `${config.email.appBaseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

      await emailService.send({
        to: user.email,
        subject: 'Verify your CloudVault email',
        text: `Verify your CloudVault email by visiting: ${verifyUrl}`,
        html: `<p>Verify your CloudVault email by clicking <a href="${verifyUrl}">Verify Email</a>.</p>`,
      });

      return config.isTest ? { sent: true, token: rawToken } : { sent: true };
    },

    async verifyEmailToken(rawToken: string): Promise<{ verified: true; userId: string }> {
      const tokenHash = hashSecurityToken(rawToken);
      const record = await securityRepo.findVerificationByHash(tokenHash);
      if (!record || record.usedAt || record.expiresAt <= new Date()) {
        throw new AppError(
          400,
          'INVALID_OR_EXPIRED_TOKEN',
          'Verification token is invalid or expired',
        );
      }

      await securityRepo.markVerificationUsed(record.id);
      return { verified: true, userId: record.userId };
    },

    async requestPasswordReset(email: string): Promise<{ sent: true; token?: string }> {
      const user = await userRepo.findByEmail(email.toLowerCase());
      if (!user) {
        // Always return generic success to prevent email enumeration
        return { sent: true };
      }

      const rawToken = crypto.randomBytes(32).toString('base64url');
      const tokenHash = hashSecurityToken(rawToken);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      await securityRepo.createPasswordResetToken(user.id, tokenHash, expiresAt);
      const resetUrl = `${config.email.appBaseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

      await emailService.send({
        to: user.email,
        subject: 'Reset your CloudVault password',
        text: `Reset your password (valid for 30 minutes): ${resetUrl}`,
        html: `<p>Reset your CloudVault password (valid for 30 minutes): <a href="${resetUrl}">Reset Password</a>.</p>`,
      });

      return config.isTest ? { sent: true, token: rawToken } : { sent: true };
    },

    async resetPassword(rawToken: string, newPassword: string): Promise<{ reset: true }> {
      const tokenHash = hashSecurityToken(rawToken);
      const record = await securityRepo.findPasswordResetByHash(tokenHash);
      if (!record || record.usedAt || record.expiresAt <= new Date()) {
        throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'Reset token is invalid or expired');
      }

      const passwordHash = await hashPassword(newPassword);
      await securityRepo.updatePasswordHash(record.userId, passwordHash);
      await securityRepo.markPasswordResetUsed(record.id);
      await securityRepo.revokeAllUserRefreshTokens(record.userId);
      return { reset: true };
    },
  };
}

export type AccountSecurityService = ReturnType<typeof createAccountSecurityService>;
