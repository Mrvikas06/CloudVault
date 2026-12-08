import {
  type TrashActionInput,
  type TrashListResponse,
  type TrashResourceType,
} from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { type ActivityService } from '../activity/activity.service.js';
import { type FolderRepository } from '../folders/folder.repository.js';
import { type QuotaService } from '../quota/quota.service.js';
import { type StorageService } from '../storage/storage.service.js';
import { toTrashedFile, toTrashedFolder, type TrashRepository } from './trash.repository.js';

export interface TrashServiceDeps {
  trashRepo: TrashRepository;
  folderRepo: FolderRepository;
  storage: StorageService;
  quotaService: QuotaService;
  activityService?: ActivityService;
}

export function createTrashService({
  trashRepo,
  folderRepo,
  storage,
  quotaService,
  activityService,
}: TrashServiceDeps) {
  async function deleteFolderRecursively(folderId: string, userId: string): Promise<void> {
    const childFolders = await trashRepo.listFoldersInParentAnyState(folderId, userId);
    for (const child of childFolders) {
      await deleteFolderRecursively(child.id, userId);
    }

    const childFiles = await trashRepo.listFilesInFolderAnyState(folderId, userId);
    for (const file of childFiles) {
      await storage.deleteObject(file.storageKey).catch(() => undefined);
      await trashRepo.hardDeleteFile(file.id, userId);
    }

    await trashRepo.hardDeleteFolder(folderId, userId);
  }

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
        await activityService
          ?.record({
            userId,
            action: 'delete',
            resourceType: 'file',
            resourceId: deleted.id,
            resourceName: deleted.name,
          })
          .catch(() => undefined);
        return { deleted: true };
      }

      const deleted = await trashRepo.softDeleteFolder(input.id, userId);
      if (!deleted) {
        throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
      }
      await activityService
        ?.record({
          userId,
          action: 'delete',
          resourceType: 'folder',
          resourceId: deleted.id,
          resourceName: deleted.name,
        })
        .catch(() => undefined);
      return { deleted: true };
    },

    async restore(userId: string, input: TrashActionInput): Promise<{ restored: true }> {
      if (input.resourceType === 'file') {
        const trashed = await trashRepo.findTrashedFile(input.id, userId);
        if (!trashed) {
          throw new AppError(404, 'FILE_NOT_FOUND', 'Trashed file not found');
        }
        const targetFolder =
          trashed.folderId !== null
            ? await folderRepo.findByIdForOwner(trashed.folderId, userId)
            : null;
        await trashRepo.restoreFile(input.id, userId, targetFolder ? targetFolder.id : null);
        await activityService
          ?.record({
            userId,
            action: 'restore',
            resourceType: 'file',
            resourceId: trashed.id,
            resourceName: trashed.name,
          })
          .catch(() => undefined);
        return { restored: true };
      }

      const trashed = await trashRepo.findTrashedFolder(input.id, userId);
      if (!trashed) {
        throw new AppError(404, 'FOLDER_NOT_FOUND', 'Trashed folder not found');
      }
      const targetParent =
        trashed.parentId !== null
          ? await folderRepo.findByIdForOwner(trashed.parentId, userId)
          : null;
      await trashRepo.restoreFolder(input.id, userId, targetParent ? targetParent.id : null);
      await activityService
        ?.record({
          userId,
          action: 'restore',
          resourceType: 'folder',
          resourceId: trashed.id,
          resourceName: trashed.name,
        })
        .catch(() => undefined);
      return { restored: true };
    },

    async permanentDelete(
      userId: string,
      resourceType: TrashResourceType,
      id: string,
    ): Promise<{ deleted: true }> {
      if (resourceType === 'file') {
        const trashed = await trashRepo.findTrashedFile(id, userId);
        if (!trashed) {
          throw new AppError(404, 'FILE_NOT_FOUND', 'Trashed file not found');
        }
        await storage.deleteObject(trashed.storageKey).catch(() => undefined);
        await trashRepo.hardDeleteFile(id, userId);
        await quotaService.getUsage(userId);
        return { deleted: true };
      }

      const trashed = await trashRepo.findTrashedFolder(id, userId);
      if (!trashed) {
        throw new AppError(404, 'FOLDER_NOT_FOUND', 'Trashed folder not found');
      }
      await deleteFolderRecursively(id, userId);
      await quotaService.getUsage(userId);
      return { deleted: true };
    },

    async emptyTrash(userId: string): Promise<{ deletedCount: number }> {
      const [trashedFiles, trashedFolders] = await Promise.all([
        trashRepo.listTrashedFiles(userId),
        trashRepo.listTrashedFolders(userId),
      ]);

      await Promise.all(
        trashedFiles.map(async (file) => {
          await storage.deleteObject(file.storageKey).catch(() => undefined);
          await trashRepo.hardDeleteFile(file.id, userId);
        }),
      );

      for (const folder of trashedFolders) {
        await deleteFolderRecursively(folder.id, userId);
      }

      await quotaService.getUsage(userId);
      return { deletedCount: trashedFiles.length + trashedFolders.length };
    },
  };
}

export type TrashService = ReturnType<typeof createTrashService>;
