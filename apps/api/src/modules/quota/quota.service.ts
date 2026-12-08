import { type StorageUsage } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { validateUploadSize } from '../files/file-rules.js';
import { type UserRepository } from '../users/user.repository.js';
import { type QuotaRepository } from './quota.repository.js';

export interface QuotaServiceDeps {
  quotaRepo: QuotaRepository;
  userRepo: UserRepository;
}

export function createQuotaService({ quotaRepo, userRepo }: QuotaServiceDeps) {
  return {
    async getUsage(userId: string): Promise<StorageUsage> {
      const user = await userRepo.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
      }

      const summary = await quotaRepo.summarizeUserStorage(userId);
      const usedBytes = summary.activeBytes + summary.trashedBytes;
      const quotaBytes = Math.max(1, user.storageQuotaBytes);
      const remainingBytes = Math.max(0, quotaBytes - usedBytes);
      const percentage = Math.min(100, Math.round((usedBytes / quotaBytes) * 100));

      if (user.storageUsedBytes !== usedBytes) {
        await userRepo.setStorageUsed(userId, usedBytes);
      }

      return {
        usedBytes,
        quotaBytes,
        remainingBytes,
        percentage,
        activeBytes: summary.activeBytes,
        trashedBytes: summary.trashedBytes,
        fileCount: summary.fileCount,
      };
    },

    async assertQuotaAvailable(userId: string, additionalBytes: number): Promise<StorageUsage> {
      const usage = await this.getUsage(userId);
      validateUploadSize(additionalBytes, usage.quotaBytes, usage.usedBytes);
      return usage;
    },
  };
}

export type QuotaService = ReturnType<typeof createQuotaService>;
