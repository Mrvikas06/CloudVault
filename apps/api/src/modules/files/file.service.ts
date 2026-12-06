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
  };
}

export type FileService = ReturnType<typeof createFileService>;
