import sharp from 'sharp';
import { type FileJobPayload } from '../queues.js';
import { type FileRepository, drizzleFileRepository } from '../../modules/files/file.repository.js';
import { type StorageService, s3StorageService } from '../../modules/storage/storage.service.js';

export interface ThumbnailJobDeps {
  fileRepo: FileRepository;
  storage: StorageService;
}

export async function runThumbnailJob(
  payload: FileJobPayload,
  deps: ThumbnailJobDeps = {
    fileRepo: drizzleFileRepository,
    storage: s3StorageService,
  },
): Promise<{ generated: boolean; thumbnailKey?: string }> {
  if (!payload.mimeType.startsWith('image/')) {
    return { generated: false };
  }

  if (!deps.storage.getObjectBuffer || !deps.storage.putObjectBuffer) {
    return { generated: false };
  }

  const sourceBuffer = await deps.storage.getObjectBuffer(payload.storageKey);
  if (sourceBuffer.length === 0) {
    return { generated: false };
  }

  const thumbnailBuffer = await sharp(sourceBuffer)
    .resize(256, 256, { fit: 'cover', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  const thumbnailKey = `${payload.storageKey}.thumb.webp`;
  await deps.storage.putObjectBuffer({
    key: thumbnailKey,
    body: thumbnailBuffer,
    contentType: 'image/webp',
  });

  await deps.fileRepo.updateThumbnailKey?.(payload.fileId, thumbnailKey);
  return { generated: true, thumbnailKey };
}
