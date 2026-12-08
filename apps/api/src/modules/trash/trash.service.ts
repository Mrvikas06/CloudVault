import { type TrashActionInput, type TrashListResponse } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { type FolderRepository } from '../folders/folder.repository.js';
import { type QuotaService } from '../quota/quota.service.js';
import { type StorageService } from '../storage/storage.service.js';
import { toTrashedFile, toTrashedFolder, type TrashRepository } from './trash.repository.js';

export interface TrashServiceDeps {
  trashRepo: TrashRepository;
  folderRepo: FolderRepository;
  storage: StorageService;
  quotaService: QuotaService;
}

export function createTrashService({ trashRepo }: TrashServiceDeps) {
  return {
    async listTrash(userId: string): Promise<TrashListResponse> {
      const [files, folders] = await Promise.all([
        trashRepo.listTrashedFiles(userId),
        trashRepo.listTrashedFolders(userId),
      ]);
      return {
        files: files.map(toTrashedFile),
        folders: folders.map(toTrashedFolder),
      };
    },

    async softDelete(userId: string, input: TrashActionInput): Promise<{ deleted: true }> {
      if (input.resourceType === 'file') {
        const deleted = await trashRepo.softDeleteFile(input.id, userId);
        if (!deleted) {
          throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
        }
        return { deleted: true };
      }

      const deleted = await trashRepo.softDeleteFolder(input.id, userId);
      if (!deleted) {
        throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
      }
      return { deleted: true };
    },
  };
}

export type TrashService = ReturnType<typeof createTrashService>;
