import {
  type FileItem,
  MULTIPART_CHUNK_SIZE_BYTES,
  type MultipartAbortInput,
  type MultipartCompleteInput,
  type MultipartInitInput,
  type MultipartPartUrlInput,
  type PresignUploadInput,
} from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { enqueueFileProcessingJobs } from '../../jobs/queues.js';
import { type ActivityService } from '../activity/activity.service.js';
import { type FolderRepository } from '../folders/folder.repository.js';
import { type QuotaService } from '../quota/quota.service.js';
import { buildSafeStorageKey, sanitizeFileName } from '../storage/storage-key.js';
import { type StorageService } from '../storage/storage.service.js';
import { type UserRepository } from '../users/user.repository.js';
import { type FileRepository, toFileItem } from './file.repository.js';
import { validateFileType, validateUploadSize } from './file-rules.js';

export interface FileServiceDeps {
  fileRepo: FileRepository;
  userRepo: UserRepository;
  storage: StorageService;
  folderRepo?: FolderRepository;
  quotaService?: QuotaService;
  activityService?: ActivityService;
}

export function createFileService({
  fileRepo,
  userRepo,
  storage,
  folderRepo,
  quotaService,
  activityService,
}: FileServiceDeps) {
  async function finalizePendingFile(userId: string, fileId: string): Promise<{ file: FileItem }> {
    const record = await fileRepo.findByIdForOwner(fileId, userId);
    if (!record) {
      throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
    }
    if (record.status !== 'pending') {
      throw new AppError(409, 'INVALID_FILE_STATE', 'File upload has already been finalized');
    }

    const objectMeta = await storage.headObject(record.storageKey);
    if (!objectMeta) {
      throw new AppError(400, 'OBJECT_NOT_UPLOADED', 'Uploaded object was not found in storage');
    }

    const user = await userRepo.findById(userId);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
    }

    try {
      if (quotaService) {
        await quotaService.assertQuotaAvailable(userId, objectMeta.size);
      } else {
        validateUploadSize(objectMeta.size, user.storageQuotaBytes, user.storageUsedBytes);
      }
    } catch (err) {
      await storage.deleteObject(record.storageKey).catch(() => undefined);
      await fileRepo.markFailed(record.id);
      throw err;
    }

    const updated = await fileRepo.markReady(record.id, objectMeta.size);
    if (quotaService) {
      await quotaService.getUsage(userId);
    } else {
      await userRepo.incrementStorageUsed(userId, objectMeta.size);
    }

    await activityService
      ?.record({
        userId,
        action: 'upload',
        resourceType: 'file',
        resourceId: updated.id,
        resourceName: updated.name,
        metadata: { sizeBytes: objectMeta.size },
      })
      .catch(() => undefined);

    await enqueueFileProcessingJobs({
      fileId: updated.id,
      ownerId: updated.ownerId,
      storageKey: updated.storageKey,
      mimeType: updated.mimeType,
      fileName: updated.name,
    }).catch(() => undefined);

    return { file: toFileItem(updated) };
  }

  async function preparePendingFile(userId: string, input: PresignUploadInput) {
    const user = await userRepo.findById(userId);
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
    }

    const folderId = input.folderId ?? null;
    if (folderId !== null && folderRepo) {
      const folder = await folderRepo.findByIdForOwner(folderId, userId);
      if (!folder) {
        throw new AppError(404, 'FOLDER_NOT_FOUND', 'Target folder not found');
      }
    }

    const mimeType = validateFileType(input.fileName, input.mimeType);
    if (quotaService) {
      await quotaService.assertQuotaAvailable(userId, input.sizeBytes);
    } else {
      validateUploadSize(input.sizeBytes, user.storageQuotaBytes, user.storageUsedBytes);
    }

    const safeDisplayName = sanitizeFileName(input.fileName);
    const storageKey = buildSafeStorageKey(userId, safeDisplayName);

    const record = await fileRepo.create({
      ownerId: userId,
      folderId,
      name: safeDisplayName,
      storageKey,
      mimeType,
      sizeBytes: input.sizeBytes,
      contentHash: input.contentHash ?? null,
    });

    return { record, mimeType, storageKey };
  }

  return {
    async listFiles(userId: string): Promise<FileItem[]> {
      const records = await fileRepo.listReadyByOwner(userId);
      return records.map(toFileItem);
    },

    async presignUpload(
      userId: string,
      input: PresignUploadInput,
    ): Promise<{ file: FileItem; uploadUrl: string }> {
      const { record, mimeType, storageKey } = await preparePendingFile(userId, input);
      const uploadUrl = await storage.getPresignedUploadUrl({
        key: storageKey,
        contentType: mimeType,
        contentLength: input.sizeBytes,
      });

      return {
        file: toFileItem(record),
        uploadUrl,
      };
    },

    confirmUpload(userId: string, fileId: string): Promise<{ file: FileItem }> {
      return finalizePendingFile(userId, fileId);
    },

    async initMultipartUpload(
      userId: string,
      input: MultipartInitInput,
    ): Promise<{ file: FileItem; uploadId: string; chunkSizeBytes: number }> {
      const { record, mimeType, storageKey } = await preparePendingFile(userId, input);
      const { uploadId } = await storage.createMultipartUpload({
        key: storageKey,
        contentType: mimeType,
      });

      return {
        file: toFileItem(record),
        uploadId,
        chunkSizeBytes: MULTIPART_CHUNK_SIZE_BYTES,
      };
    },

    async getMultipartPartUrl(
      userId: string,
      input: MultipartPartUrlInput,
    ): Promise<{ url: string }> {
      const record = await fileRepo.findByIdForOwner(input.fileId, userId);
      if (!record) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      if (record.status !== 'pending') {
        throw new AppError(409, 'INVALID_FILE_STATE', 'File upload is not pending');
      }

      const url = await storage.getPresignedPartUrl({
        key: record.storageKey,
        uploadId: input.uploadId,
        partNumber: input.partNumber,
      });

      return { url };
    },

    async completeMultipartUpload(
      userId: string,
      input: MultipartCompleteInput,
    ): Promise<{ file: FileItem }> {
      const record = await fileRepo.findByIdForOwner(input.fileId, userId);
      if (!record) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      if (record.status !== 'pending') {
        throw new AppError(409, 'INVALID_FILE_STATE', 'File upload is not pending');
      }

      await storage.completeMultipartUpload({
        key: record.storageKey,
        uploadId: input.uploadId,
        parts: input.parts,
      });

      return finalizePendingFile(userId, input.fileId);
    },

    async abortMultipartUpload(userId: string, input: MultipartAbortInput): Promise<void> {
      const record = await fileRepo.findByIdForOwner(input.fileId, userId);
      if (!record) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      await storage
        .abortMultipartUpload({ key: record.storageKey, uploadId: input.uploadId })
        .catch(() => undefined);
      await fileRepo.markFailed(record.id);
    },

    async getPresignedDownload(
      userId: string,
      fileId: string,
    ): Promise<{ url: string; fileName: string; mimeType: string; sizeBytes: number }> {
      const record = await fileRepo.findByIdForOwner(fileId, userId);
      if (!record || record.status !== 'ready') {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      if (record.isQuarantined || record.scanStatus === 'infected') {
        throw new AppError(403, 'FILE_QUARANTINED', 'File is quarantined due to detected malware');
      }

      const url = await storage.getPresignedDownloadUrl({
        key: record.storageKey,
        fileName: record.name,
      });

      await activityService
        ?.record({
          userId,
          action: 'download',
          resourceType: 'file',
          resourceId: record.id,
          resourceName: record.name,
        })
        .catch(() => undefined);

      return {
        url,
        fileName: record.name,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
      };
    },

    async getPresignedPreview(
      userId: string,
      fileId: string,
    ): Promise<{ url: string; fileName: string; mimeType: string; sizeBytes: number }> {
      const record = await fileRepo.findByIdForOwner(fileId, userId);
      if (!record || record.status !== 'ready') {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      if (record.isQuarantined || record.scanStatus === 'infected') {
        throw new AppError(403, 'FILE_QUARANTINED', 'File is quarantined due to detected malware');
      }

      const url = await storage.getPresignedPreviewUrl({
        key: record.storageKey,
        mimeType: record.mimeType,
      });

      return {
        url,
        fileName: record.name,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
      };
    },

    async getPresignedThumbnail(userId: string, fileId: string): Promise<{ url: string | null }> {
      const record = await fileRepo.findByIdForOwner(fileId, userId);
      if (!record || record.status !== 'ready' || !record.thumbnailKey) {
        return { url: null };
      }
      if (record.isQuarantined || record.scanStatus === 'infected') {
        return { url: null };
      }

      const url = await storage.getPresignedPreviewUrl({
        key: record.thumbnailKey,
        mimeType: 'image/webp',
      });

      return { url };
    },

    async renameFile(userId: string, fileId: string, name: string): Promise<{ file: FileItem }> {
      const sanitized = sanitizeFileName(name);
      const updated = await fileRepo.rename(fileId, userId, sanitized);
      if (!updated) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      await activityService
        ?.record({
          userId,
          action: 'rename',
          resourceType: 'file',
          resourceId: updated.id,
          resourceName: updated.name,
        })
        .catch(() => undefined);
      return { file: toFileItem(updated) };
    },

    async listStarredFiles(userId: string): Promise<FileItem[]> {
      const records = fileRepo.listStarred
        ? await fileRepo.listStarred(userId)
        : (await fileRepo.listReadyByOwner(userId)).filter((r) => r.isStarred);
      return records.map(toFileItem);
    },

    async findDuplicatesByHash(userId: string, contentHash: string): Promise<FileItem[]> {
      const records = fileRepo.findByContentHash
        ? await fileRepo.findByContentHash(userId, contentHash)
        : (await fileRepo.listReadyByOwner(userId)).filter((r) => r.contentHash === contentHash);
      return records.map(toFileItem);
    },

    async listRecentFiles(userId: string, limit = 30): Promise<FileItem[]> {
      const clamped = Math.max(1, Math.min(100, limit));
      const records = fileRepo.listRecent
        ? await fileRepo.listRecent(userId, clamped)
        : (await fileRepo.listReadyByOwner(userId))
            .slice()
            .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
            .slice(0, clamped);
      return records.map(toFileItem);
    },

    async setFileStarred(
      userId: string,
      fileId: string,
      isStarred: boolean,
    ): Promise<{ file: FileItem }> {
      if (!fileRepo.setStarred) {
        throw new AppError(501, 'NOT_IMPLEMENTED', 'Starred files not supported');
      }
      const updated = await fileRepo.setStarred(fileId, userId, isStarred);
      if (!updated) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      return { file: toFileItem(updated) };
    },

    async setFileColorLabel(
      userId: string,
      fileId: string,
      colorLabel: string,
    ): Promise<{ file: FileItem }> {
      if (!fileRepo.setColorLabel) {
        throw new AppError(501, 'NOT_IMPLEMENTED', 'Color labels not supported');
      }
      const updated = await fileRepo.setColorLabel(fileId, userId, colorLabel);
      if (!updated) {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }
      return { file: toFileItem(updated) };
    },

    async duplicateFile(
      userId: string,
      fileId: string,
      targetFolderId?: string | null,
    ): Promise<{ file: FileItem }> {
      const source = await fileRepo.findByIdForOwner(fileId, userId);
      if (!source || source.status !== 'ready') {
        throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
      }

      const user = await userRepo.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
      }

      if (quotaService) {
        await quotaService.assertQuotaAvailable(userId, source.sizeBytes);
      } else {
        validateUploadSize(source.sizeBytes, user.storageQuotaBytes, user.storageUsedBytes);
      }

      const destFolderId =
        targetFolderId !== undefined ? targetFolderId : (source.folderId ?? null);
      if (destFolderId !== null && folderRepo) {
        const folder = await folderRepo.findByIdForOwner(destFolderId, userId);
        if (!folder) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Target folder not found');
        }
      }

      const dotIndex = source.name.lastIndexOf('.');
      const copyName =
        dotIndex > 0
          ? `${source.name.slice(0, dotIndex)} (copy)${source.name.slice(dotIndex)}`
          : `${source.name} (copy)`;
      const destKey = buildSafeStorageKey(userId, copyName);

      if (storage.copyObject) {
        await storage.copyObject(source.storageKey, destKey);
      }

      const created = await fileRepo.create({
        ownerId: userId,
        folderId: destFolderId,
        name: copyName,
        storageKey: destKey,
        mimeType: source.mimeType,
        sizeBytes: source.sizeBytes,
      });

      const ready = await fileRepo.markReady(created.id, source.sizeBytes);
      if (quotaService) {
        await quotaService.getUsage(userId);
      } else {
        await userRepo.incrementStorageUsed(userId, source.sizeBytes);
      }

      await activityService
        ?.record({
          userId,
          action: 'upload',
          resourceType: 'file',
          resourceId: ready.id,
          resourceName: ready.name,
          metadata: { duplicatedFrom: source.id },
        })
        .catch(() => undefined);

      return { file: toFileItem(ready) };
    },
  };
}

export type FileService = ReturnType<typeof createFileService>;
