import { type QuotaService } from '../quota/quota.service.js';
import { type StorageService } from '../storage/storage.service.js';
import { type TrashRepository } from './trash.repository.js';

export interface AutoPurgeDeps {
  trashRepo: TrashRepository;
  storage: StorageService;
  quotaService: QuotaService;
  retentionDays?: number;
}

export async function purgeExpiredTrash({
  trashRepo,
  storage,
  quotaService,
  retentionDays = 30,
}: AutoPurgeDeps): Promise<{ purgedFiles: number; purgedFolders: number }> {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const [expiredFiles, expiredFolders] = await Promise.all([
    trashRepo.findExpiredTrashedFiles(cutoff),
    trashRepo.findExpiredTrashedFolders(cutoff),
  ]);

  const affectedUserIds = new Set<string>();

  let purgedFiles = 0;
  for (const file of expiredFiles) {
    await storage.deleteObject(file.storageKey).catch(() => undefined);
    await trashRepo.hardDeleteFile(file.id, file.ownerId);
    affectedUserIds.add(file.ownerId);
    purgedFiles += 1;
  }

  let purgedFolders = 0;
  for (const folder of expiredFolders) {
    await trashRepo.hardDeleteFolder(folder.id, folder.ownerId);
    affectedUserIds.add(folder.ownerId);
    purgedFolders += 1;
  }

  for (const userId of affectedUserIds) {
    await quotaService.getUsage(userId);
  }

  return { purgedFiles, purgedFolders };
}
