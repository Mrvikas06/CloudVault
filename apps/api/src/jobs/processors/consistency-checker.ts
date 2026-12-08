import { type FileRepository, drizzleFileRepository } from '../../modules/files/file.repository.js';
import { type StorageService, s3StorageService } from '../../modules/storage/storage.service.js';

export interface ConsistencyCheckDeps {
  fileRepo: FileRepository;
  storage: StorageService;
}

export interface ConsistencyReport {
  checkedFiles: number;
  missingInStorage: string[];
  sizeMismatches: Array<{ fileId: string; dbSize: number; storageSize: number }>;
  untrackedInDb: string[];
}

export async function runConsistencyCheckJob(
  deps: ConsistencyCheckDeps = {
    fileRepo: drizzleFileRepository,
    storage: s3StorageService,
  },
): Promise<ConsistencyReport> {
  const readyFiles = deps.fileRepo.listAllReady ? await deps.fileRepo.listAllReady() : [];
  const storedObjects = await deps.storage.listObjects('');
  const storedByKey = new Map(storedObjects.map((obj) => [obj.key, obj]));

  const knownKeys = new Set<string>(
    deps.fileRepo.listAllStorageKeys ? await deps.fileRepo.listAllStorageKeys() : [],
  );

  const missingInStorage: string[] = [];
  const sizeMismatches: Array<{ fileId: string; dbSize: number; storageSize: number }> = [];

  for (const file of readyFiles) {
    knownKeys.add(file.storageKey);
    if (file.thumbnailKey) {
      knownKeys.add(file.thumbnailKey);
    }

    const stored = storedByKey.get(file.storageKey);
    if (!stored) {
      missingInStorage.push(file.id);
      continue;
    }

    if (stored.size !== file.sizeBytes) {
      sizeMismatches.push({
        fileId: file.id,
        dbSize: file.sizeBytes,
        storageSize: stored.size,
      });
    }
  }

  const untrackedInDb = storedObjects
    .filter((obj) => !knownKeys.has(obj.key))
    .map((obj) => obj.key);

  return {
    checkedFiles: readyFiles.length,
    missingInStorage,
    sizeMismatches,
    untrackedInDb,
  };
}
