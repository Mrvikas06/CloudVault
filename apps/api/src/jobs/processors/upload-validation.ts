import crypto from 'node:crypto';
import { type FileJobPayload } from '../queues.js';
import { type FileRepository, drizzleFileRepository } from '../../modules/files/file.repository.js';
import { type StorageService, s3StorageService } from '../../modules/storage/storage.service.js';
import { detectMagicBytes, isMagicMimeCompatible } from './magic-bytes.js';

export interface UploadValidationDeps {
  fileRepo: FileRepository;
  storage: StorageService;
}

export async function runUploadValidationJob(
  payload: FileJobPayload,
  deps: UploadValidationDeps = {
    fileRepo: drizzleFileRepository,
    storage: s3StorageService,
  },
): Promise<{ valid: boolean; reason?: string }> {
  const file = await deps.fileRepo.findByIdForOwner(payload.fileId, payload.ownerId);
  if (!file) {
    return { valid: false, reason: 'FILE_NOT_FOUND' };
  }

  const head = await deps.storage.headObject(payload.storageKey);
  if (!head || head.size <= 0) {
    await deps.fileRepo.markFailed(file.id);
    return { valid: false, reason: 'MISSING_OR_EMPTY_OBJECT' };
  }

  if (file.sizeBytes !== head.size) {
    await deps.fileRepo.markFailed(file.id);
    await deps.storage.deleteObject(payload.storageKey).catch(() => undefined);
    return { valid: false, reason: 'SIZE_MISMATCH' };
  }

  if (deps.storage.getObjectBuffer) {
    const headerBytes = await deps.storage.getObjectBuffer(payload.storageKey, 64);
    const detected = detectMagicBytes(headerBytes);
    if (
      detected.isDangerousExecutable ||
      !isMagicMimeCompatible(file.mimeType, detected.mimeType)
    ) {
      await deps.fileRepo.markFailed(file.id);
      await deps.storage.deleteObject(payload.storageKey).catch(() => undefined);
      return { valid: false, reason: 'MAGIC_BYTE_MISMATCH' };
    }

    if (!file.contentHash) {
      const fullBuffer = await deps.storage.getObjectBuffer(payload.storageKey);
      const sha256 = crypto.createHash('sha256').update(fullBuffer).digest('hex');
      await deps.fileRepo.updateContentHash?.(file.id, sha256);
    }
  }

  return { valid: true };
}
