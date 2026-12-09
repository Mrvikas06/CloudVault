import crypto from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { recoveryCodes, totpSettings } from '../../db/schema/security.js';
import { AppError } from '../../middleware/error-handler.js';
import { type UserRepository } from '../users/user.repository.js';
import { hashSecurityToken } from './account-security.service.js';
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from './totp.js';

export interface TotpRecord {
  userId: string;
  secret: string;
  enabled: boolean;
  verifiedAt: Date | null;
}

export interface RecoveryCodeRecord {
  id: string;
  userId: string;
  codeHash: string;
  usedAt: Date | null;
}

export interface TotpRepository {
  upsertSecret(userId: string, secret: string): Promise<TotpRecord>;
  findByUserId(userId: string): Promise<TotpRecord | null>;
  setEnabled(userId: string, enabled: boolean): Promise<void>;
  replaceRecoveryCodes(userId: string, codeHashes: string[]): Promise<void>;
  listUnusedRecoveryCodes(userId: string): Promise<RecoveryCodeRecord[]>;
  markRecoveryCodeUsed(id: string): Promise<void>;
}

export const drizzleTotpRepository: TotpRepository = {
  async upsertSecret(userId, secret) {
    const [row] = await db
      .insert(totpSettings)
      .values({ userId, secret, enabled: false })
      .onConflictDoUpdate({
        target: totpSettings.userId,
        set: { secret, enabled: false, verifiedAt: null },
      })
      .returning();
    if (!row) {
      throw new Error('Failed to store TOTP secret');
    }
    return row;
  },
  async findByUserId(userId) {
    const [row] = await db
      .select()
      .from(totpSettings)
      .where(eq(totpSettings.userId, userId))
      .limit(1);
    return row ?? null;
  },
  async setEnabled(userId, enabled) {
    await db
      .update(totpSettings)
      .set({ enabled, verifiedAt: enabled ? new Date() : null })
      .where(eq(totpSettings.userId, userId));
  },
  async replaceRecoveryCodes(userId, codeHashes) {
    await db.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));
    if (codeHashes.length > 0) {
      await db.insert(recoveryCodes).values(codeHashes.map((codeHash) => ({ userId, codeHash })));
    }
  },
  async listUnusedRecoveryCodes(userId) {
    return db
      .select()
      .from(recoveryCodes)
      .where(and(eq(recoveryCodes.userId, userId), isNull(recoveryCodes.usedAt)));
  },
  async markRecoveryCodeUsed(id) {
    await db.update(recoveryCodes).set({ usedAt: new Date() }).where(eq(recoveryCodes.id, id));
  },
};

export interface TotpServiceDeps {
  totpRepo: TotpRepository;
  userRepo: UserRepository;
}

export function createTotpService({ totpRepo, userRepo }: TotpServiceDeps) {
  async function generateAndStoreRecoveryCodes(userId: string): Promise<string[]> {
    const rawCodes = Array.from({ length: 8 }, () =>
      crypto.randomBytes(5).toString('hex').toUpperCase(),
    );
    const hashes = rawCodes.map((code) => hashSecurityToken(code));
    await totpRepo.replaceRecoveryCodes(userId, hashes);
    return rawCodes;
  }

  return {
    async setupTotp(userId: string): Promise<{ secret: string; otpauthUri: string }> {
      const user = await userRepo.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      const secret = generateTotpSecret();
      await totpRepo.upsertSecret(userId, secret);
      return {
        secret,
        otpauthUri: buildOtpAuthUri(user.email, secret),
      };
    },

    async enableTotp(
      userId: string,
      code: string,
    ): Promise<{ enabled: true; recoveryCodes: string[] }> {
      const record = await totpRepo.findByUserId(userId);
      if (!record) {
        throw new AppError(400, 'TOTP_NOT_INITIALIZED', 'Initialize TOTP setup first');
      }
      if (!verifyTotpCode(record.secret, code)) {
        throw new AppError(400, 'INVALID_TOTP_CODE', 'Invalid authenticator code');
      }
      await totpRepo.setEnabled(userId, true);
      const codes = await generateAndStoreRecoveryCodes(userId);
      return { enabled: true, recoveryCodes: codes };
    },

    async disableTotp(userId: string, code: string): Promise<{ enabled: false }> {
      const record = await totpRepo.findByUserId(userId);
      if (!record || !record.enabled) {
        throw new AppError(400, 'TOTP_NOT_ENABLED', 'Two-factor authentication is not enabled');
      }
      if (!verifyTotpCode(record.secret, code)) {
        throw new AppError(400, 'INVALID_TOTP_CODE', 'Invalid authenticator code');
      }
      await totpRepo.setEnabled(userId, false);
      await totpRepo.replaceRecoveryCodes(userId, []);
      return { enabled: false };
    },

    async getStatus(userId: string): Promise<{ enabled: boolean; remainingRecoveryCodes: number }> {
      const [record, codes] = await Promise.all([
        totpRepo.findByUserId(userId),
        totpRepo.listUnusedRecoveryCodes(userId),
      ]);
      return {
        enabled: Boolean(record?.enabled),
        remainingRecoveryCodes: codes.length,
      };
    },

    async verifyChallenge(userId: string, codeOrRecovery: string): Promise<boolean> {
      const record = await totpRepo.findByUserId(userId);
      if (!record || !record.enabled) {
        return true;
      }

      if (verifyTotpCode(record.secret, codeOrRecovery)) {
        return true;
      }

      const candidateHash = hashSecurityToken(codeOrRecovery.trim().toUpperCase());
      const unused = await totpRepo.listUnusedRecoveryCodes(userId);
      const match = unused.find((c) => c.codeHash === candidateHash);
      if (match) {
        await totpRepo.markRecoveryCodeUsed(match.id);
        return true;
      }

      return false;
    },

    regenerateRecoveryCodes: generateAndStoreRecoveryCodes,
  };
}

export type TotpService = ReturnType<typeof createTotpService>;
