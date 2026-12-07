import { type CreateFolderInput, type FolderItem } from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { type FolderRepository, toFolderItem } from './folder.repository.js';

export interface FolderServiceDeps {
  folderRepo: FolderRepository;
}

export function createFolderService({ folderRepo }: FolderServiceDeps) {
  return {
    async createFolder(userId: string, input: CreateFolderInput): Promise<{ folder: FolderItem }> {
      const parentId = input.parentId ?? null;
      if (parentId !== null) {
        const parent = await folderRepo.findByIdForOwner(parentId, userId);
        if (!parent) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Parent folder not found');
        }
      }

      const duplicate = await folderRepo.findByNameInParent(userId, parentId, input.name);
      if (duplicate) {
        throw new AppError(
          409,
          'FOLDER_ALREADY_EXISTS',
          'A folder with this name already exists here',
        );
      }

      const created = await folderRepo.create({
        ownerId: userId,
        parentId,
        name: input.name,
      });

      return { folder: toFolderItem(created) };
    },
  };
}

export type FolderService = ReturnType<typeof createFolderService>;
