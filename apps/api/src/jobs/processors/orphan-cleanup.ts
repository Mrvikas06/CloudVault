import { type FileRepository, drizzleFileRepository } from '../../modules/files/file.repository.js';
import { type StorageService, s3StorageService } from '../../modules/storage/storage.service.js';

export interface OrphanCleanupDeps {
  fileRepo: FileRepository;
  storage: StorageService;
  staleHours?: number;
}

export interface OrphanCleanupResult {
  cleanedPendingFiles: number;
  deletedOrphanObjects: number;
}

export async function runOrphanCleanupJob(
  deps: OrphanCleanupDeps = {
    fileRepo: drizzleFileRepository,
    storage: s3StorageService,
  },
): Promise<OrphanCleanupResult> {
  const staleHours = deps.staleHours ?? 24;
  const cutoff = new Date(Date.now() - staleHours * 60 * 60 * 1000);

  let cleanedPendingFiles = 0;
  const stalePending = await deps.fileRepo.findStalePending(cutoff);
  for (const file of stalePending) {
    await deps.storage.deleteObject(file.storageKey).catch(() => undefined);
    await deps.fileRepo.markFailed(file.id);
    cleanedPendingFiles += 1;
  }

  let deletedOrphanObjects = 0;
  if (deps.fileRepo.listAllStorageKeys) {
    const knownKeys = new Set(await deps.fileRepo.listAllStorageKeys());
    const storedObjects = await deps.storage.listObjects('');
    for (const obj of storedObjects) {
      const isOldEnough = !obj.lastModified || obj.lastModified < cutoff;
      if (isOldEnough && !knownKeys.has(obj.key)) {
        await deps.storage.deleteObject(obj.key).catch(() => undefined);
        deletedOrphanObjects += 1;
      }
    }
  }

  return { cleanedPendingFiles, deletedOrphanObjects };
}
