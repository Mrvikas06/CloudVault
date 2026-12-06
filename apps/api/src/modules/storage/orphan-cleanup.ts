import { type FileRepository } from '../files/file.repository.js';
import { type StorageService } from './storage.service.js';

export interface OrphanCleanupDeps {
  fileRepo: FileRepository;
  storage: StorageService;
  olderThanMinutes?: number;
}

export async function cleanupOrphanUploads({
  fileRepo,
  storage,
  olderThanMinutes = 60,
}: OrphanCleanupDeps): Promise<{ cleanedCount: number }> {
  const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000);
  const staleFiles = await fileRepo.findStalePending(cutoff);

  let cleanedCount = 0;
  for (const file of staleFiles) {
    await storage.deleteObject(file.storageKey).catch(() => undefined);
    await fileRepo.markFailed(file.id);
    cleanedCount += 1;
  }

  return { cleanedCount };
}
