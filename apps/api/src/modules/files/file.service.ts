import { type FileItem, type PresignUploadInput } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { buildSafeStorageKey, sanitizeFileName } from '../storage/storage-key.js';
import { type StorageService } from '../storage/storage.service.js';
import { type UserRepository } from '../users/user.repository.js';
import { type FileRepository, toFileItem } from './file.repository.js';
import { validateFileType, validateUploadSize } from './file-rules.js';

export interface FileServiceDeps {
  fileRepo: FileRepository;
  userRepo: UserRepository;
  storage: StorageService;
}

export function createFileService({ fileRepo, userRepo, storage }: FileServiceDeps) {
  return {
    async listFiles(userId: string): Promise<FileItem[]> {
      const records = await fileRepo.listReadyByOwner(userId);
      return records.map(toFileItem);
    },

    async presignUpload(
      userId: string,
      input: PresignUploadInput,
    ): Promise<{ file: FileItem; uploadUrl: string }> {
      const user = await userRepo.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
      }

      const mimeType = validateFileType(input.fileName, input.mimeType);
      validateUploadSize(input.sizeBytes, user.storageQuotaBytes, user.storageUsedBytes);

      const safeDisplayName = sanitizeFileName(input.fileName);
      const storageKey = buildSafeStorageKey(userId, safeDisplayName);

      const record = await fileRepo.create({
        ownerId: userId,
        name: safeDisplayName,
        storageKey,
        mimeType,
        sizeBytes: input.sizeBytes,
      });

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

    async confirmUpload(userId: string, fileId: string): Promise<{ file: FileItem }> {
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
        validateUploadSize(objectMeta.size, user.storageQuotaBytes, user.storageUsedBytes);
      } catch (err) {
        await storage.deleteObject(record.storageKey).catch(() => undefined);
        await fileRepo.markFailed(record.id);
        throw err;
      }

      const updated = await fileRepo.markReady(record.id, objectMeta.size);
      await userRepo.incrementStorageUsed(userId, objectMeta.size);

      return { file: toFileItem(updated) };
    },
  };
}

export type FileService = ReturnType<typeof createFileService>;
