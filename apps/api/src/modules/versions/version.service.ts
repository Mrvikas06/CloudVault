import { type FileItem, type FileVersion } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { type FileRepository, toFileItem } from '../files/file.repository.js';
import { validateFileType, validateUploadSize } from '../files/file-rules.js';
import { type QuotaService } from '../quota/quota.service.js';
import { buildSafeStorageKey } from '../storage/storage-key.js';
import { type StorageService } from '../storage/storage.service.js';
import { type UserRepository } from '../users/user.repository.js';
import { type FileVersionRepository, toFileVersion } from './version.repository.js';

export interface VersionServiceDeps {
  versionRepo: FileVersionRepository;
  fileRepo: FileRepository;
  userRepo: UserRepository;
  storage: StorageService;
  quotaService?: QuotaService;
  maxVersionsPerFile?: number;
}

export function createVersionService({
  versionRepo,
  fileRepo,
  userRepo,
  storage,
  quotaService,
  maxVersionsPerFile = 10,
}: VersionServiceDeps) {
  async function enforceVersionLimit(fileId: string, userId: string): Promise<number> {
    const versions = await versionRepo.listByFile(fileId, userId);
    if (versions.length <= maxVersionsPerFile) {
      return 0;
    }

    // Versions are ordered descending by versionNumber; remove oldest beyond limit
    const sortedAsc = [...versions].sort((a, b) => a.versionNumber - b.versionNumber);
    const excessCount = sortedAsc.length - maxVersionsPerFile;
    const toRemove = sortedAsc.slice(0, excessCount);

    for (const oldVer of toRemove) {
      await storage.deleteObject(oldVer.storageKey).catch(() => undefined);
      await versionRepo.deleteById(oldVer.id, userId);
    }

    if (quotaService) {
      await quotaService.getUsage(userId);
    }

    return toRemove.length;
  }

  return {
    async presignNewVersion(
      userId: string,
      fileId: string,
      input: { mimeType: string; sizeBytes: number },
    ): Promise<{ uploadUrl: string; storageKey: string }> {
      const file = await fileRepo.findByIdForOwner(fileId, userId);
      if (!file || file.status !== 'ready') {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }

      const mimeType = validateFileType(file.name, input.mimeType);
      const user = await userRepo.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
      }

      if (quotaService) {
        await quotaService.assertQuotaAvailable(userId, input.sizeBytes);
      } else {
        validateUploadSize(input.sizeBytes, user.storageQuotaBytes, user.storageUsedBytes);
      }

      const storageKey = buildSafeStorageKey(userId, file.name);
      const uploadUrl = await storage.getPresignedUploadUrl({
        key: storageKey,
        contentType: mimeType,
        contentLength: input.sizeBytes,
      });

      return { uploadUrl, storageKey };
    },

    async confirmNewVersion(
      userId: string,
      fileId: string,
      input: { storageKey: string; mimeType: string; contentHash?: string | null },
    ): Promise<{ file: FileItem; archivedVersion: FileVersion; prunedCount: number }> {
      const file = await fileRepo.findByIdForOwner(fileId, userId);
      if (!file || file.status !== 'ready') {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }

      const objectMeta = await storage.headObject(input.storageKey);
      if (!objectMeta) {
        throw new AppError(400, 'OBJECT_NOT_UPLOADED', 'Uploaded version object not found');
      }

      if (quotaService) {
        await quotaService.assertQuotaAvailable(userId, objectMeta.size);
      }

      const existingVersions = await versionRepo.listByFile(fileId, userId);
      const nextVersionNumber =
        existingVersions.length > 0
          ? Math.max(...existingVersions.map((v) => v.versionNumber)) + 1
          : 1;

      const archived = await versionRepo.create({
        fileId: file.id,
        ownerId: userId,
        versionNumber: nextVersionNumber,
        storageKey: file.storageKey,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
        contentHash: file.contentHash,
      });

      const updated = await fileRepo.updateFileContent?.(file.id, userId, {
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        sizeBytes: objectMeta.size,
        contentHash: input.contentHash ?? null,
      });

      if (!updated) {
        throw new AppError(500, 'UPDATE_FAILED', 'Failed to update file to new version');
      }

      const prunedCount = await enforceVersionLimit(file.id, userId);
      if (quotaService) {
        await quotaService.getUsage(userId);
      }

      return {
        file: toFileItem(updated),
        archivedVersion: toFileVersion(archived),
        prunedCount,
      };
    },

    async listHistory(userId: string, fileId: string): Promise<{ versions: FileVersion[] }> {
      const file = await fileRepo.findByIdForOwner(fileId, userId);
      if (!file) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      const versions = await versionRepo.listByFile(fileId, userId);
      return { versions: versions.map(toFileVersion) };
    },

    async restoreVersion(
      userId: string,
      fileId: string,
      versionId: string,
    ): Promise<{ file: FileItem }> {
      const file = await fileRepo.findByIdForOwner(fileId, userId);
      if (!file) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }

      const targetVersion = await versionRepo.findById(versionId, fileId, userId);
      if (!targetVersion) {
        throw new AppError(404, 'VERSION_NOT_FOUND', 'File version not found');
      }

      const existingVersions = await versionRepo.listByFile(fileId, userId);
      const nextVersionNumber =
        existingVersions.length > 0
          ? Math.max(...existingVersions.map((v) => v.versionNumber)) + 1
          : 1;

      // Archive current live version before restoring the selected version
      await versionRepo.create({
        fileId: file.id,
        ownerId: userId,
        versionNumber: nextVersionNumber,
        storageKey: file.storageKey,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
        contentHash: file.contentHash,
      });

      const updated = await fileRepo.updateFileContent?.(file.id, userId, {
        storageKey: targetVersion.storageKey,
        mimeType: targetVersion.mimeType,
        sizeBytes: targetVersion.sizeBytes,
        contentHash: targetVersion.contentHash,
      });

      await versionRepo.deleteById(targetVersion.id, userId);
      await enforceVersionLimit(file.id, userId);

      if (!updated) {
        throw new AppError(500, 'RESTORE_FAILED', 'Failed to restore file version');
      }

      if (quotaService) {
        await quotaService.getUsage(userId);
      }

      return { file: toFileItem(updated) };
    },

    enforceVersionLimit,
  };
}

export type VersionService = ReturnType<typeof createVersionService>;
