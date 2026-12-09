import { type StorageUsage } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { type FileRepository } from '../files/file.repository.js';
import { validateUploadSize } from '../files/file-rules.js';
import { type UserRepository } from '../users/user.repository.js';
import { type QuotaRepository } from './quota.repository.js';

export interface StorageAnalytics {
  byType: Array<{ category: string; bytes: number; count: number }>;
  largestFiles: Array<{ id: string; name: string; mimeType: string; sizeBytes: number }>;
  growthByMonth: Array<{ month: string; bytes: number }>;
}

export interface QuotaServiceDeps {
  quotaRepo: QuotaRepository;
  userRepo: UserRepository;
  fileRepo?: FileRepository;
}

function classifyMimeCategory(mimeType: string): string {
  const mime = mimeType.toLowerCase();
  if (mime.startsWith('image/')) return 'images';
  if (mime.startsWith('video/')) return 'videos';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.includes('zip') || mime.includes('tar') || mime.includes('gzip')) return 'archives';
  if (
    mime === 'application/pdf' ||
    mime.startsWith('text/') ||
    mime.includes('document') ||
    mime.includes('sheet')
  ) {
    return 'documents';
  }
  return 'other';
}

export function createQuotaService({ quotaRepo, userRepo, fileRepo }: QuotaServiceDeps) {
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

    async getAnalytics(userId: string): Promise<StorageAnalytics> {
      const files = fileRepo ? await fileRepo.listReadyByOwner(userId) : [];
      const typeMap = new Map<string, { bytes: number; count: number }>();
      const monthMap = new Map<string, number>();

      for (const file of files) {
        const category = classifyMimeCategory(file.mimeType);
        const existingType = typeMap.get(category) ?? { bytes: 0, count: 0 };
        existingType.bytes += file.sizeBytes;
        existingType.count += 1;
        typeMap.set(category, existingType);

        const month = file.createdAt.toISOString().slice(0, 7);
        monthMap.set(month, (monthMap.get(month) ?? 0) + file.sizeBytes);
      }

      const byType = [...typeMap.entries()]
        .map(([category, stats]) => ({ category, ...stats }))
        .sort((a, b) => b.bytes - a.bytes);

      const largestFiles = [...files]
        .sort((a, b) => b.sizeBytes - a.sizeBytes)
        .slice(0, 5)
        .map((f) => ({
          id: f.id,
          name: f.name,
          mimeType: f.mimeType,
          sizeBytes: f.sizeBytes,
        }));

      const growthByMonth = [...monthMap.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, bytes]) => ({ month, bytes }));

      return { byType, largestFiles, growthByMonth };
    },
  };
}

export type QuotaService = ReturnType<typeof createQuotaService>;
