import {
  type CreateFolderInput,
  type FolderBreadcrumb,
  type FolderContentsResponse,
  type FolderItem,
  type MoveItemsInput,
  type RenameItemInput,
} from '@cloudvault/shared';
import { AppError } from '../../middleware/error-handler.js';
import { type ActivityService } from '../activity/activity.service.js';
import { type FileRepository, toFileItem } from '../files/file.repository.js';
import { type QuotaService } from '../quota/quota.service.js';
import { buildSafeStorageKey } from '../storage/storage-key.js';
import { type StorageService } from '../storage/storage.service.js';
import { type FolderRepository, toFolderItem } from './folder.repository.js';

export interface FolderServiceDeps {
  folderRepo: FolderRepository;
  fileRepo: FileRepository;
  activityService?: ActivityService;
  storage?: StorageService;
  quotaService?: QuotaService;
}

export function createFolderService({
  folderRepo,
  fileRepo,
  activityService,
  storage,
  quotaService,
}: FolderServiceDeps) {
  async function getBreadcrumbs(
    userId: string,
    folderId: string | null,
  ): Promise<FolderBreadcrumb[]> {
    if (folderId === null) return [];

    const trail: FolderBreadcrumb[] = [];
    const visited = new Set<string>();
    let currentId: string | null = folderId;

    while (currentId !== null) {
      if (visited.has(currentId)) {
        break;
      }
      visited.add(currentId);

      const folder = await folderRepo.findByIdForOwner(currentId, userId);
      if (!folder) {
        if (trail.length === 0) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
        }
        break;
      }

      trail.unshift({ id: folder.id, name: folder.name });
      currentId = folder.parentId ?? null;
    }

    return trail;
  }

  return {
    getBreadcrumbs,

    async listTree(userId: string): Promise<{ folders: FolderItem[] }> {
      const records = await folderRepo.listAllByOwner(userId);
      return { folders: records.map(toFolderItem) };
    },

    async getContents(userId: string, folderId: string | null): Promise<FolderContentsResponse> {
      let currentFolder: FolderItem | null = null;
      if (folderId !== null) {
        const record = await folderRepo.findByIdForOwner(folderId, userId);
        if (!record) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
        }
        currentFolder = toFolderItem(record);
      }

      const [breadcrumbs, childFolders, childFiles] = await Promise.all([
        getBreadcrumbs(userId, folderId),
        folderRepo.listByParent(userId, folderId),
        fileRepo.listReadyByOwnerInFolder(userId, folderId),
      ]);

      return {
        folder: currentFolder,
        breadcrumbs,
        folders: childFolders.map(toFolderItem),
        files: childFiles.map(toFileItem),
      };
    },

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

      await activityService
        ?.record({
          userId,
          action: 'folder_create',
          resourceType: 'folder',
          resourceId: created.id,
          resourceName: created.name,
        })
        .catch(() => undefined);

      return { folder: toFolderItem(created) };
    },

    async renameFolder(
      userId: string,
      folderId: string,
      input: RenameItemInput,
    ): Promise<{ folder: FolderItem }> {
      const existing = await folderRepo.findByIdForOwner(folderId, userId);
      if (!existing) {
        throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
      }

      if (existing.name !== input.name) {
        const duplicate = await folderRepo.findByNameInParent(
          userId,
          existing.parentId ?? null,
          input.name,
        );
        if (duplicate && duplicate.id !== folderId) {
          throw new AppError(
            409,
            'FOLDER_ALREADY_EXISTS',
            'A folder with this name already exists here',
          );
        }
      }

      const updated = await folderRepo.rename(folderId, userId, input.name);
      if (!updated) {
        throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
      }

      await activityService
        ?.record({
          userId,
          action: 'rename',
          resourceType: 'folder',
          resourceId: updated.id,
          resourceName: updated.name,
        })
        .catch(() => undefined);

      return { folder: toFolderItem(updated) };
    },

    async moveItems(userId: string, input: MoveItemsInput): Promise<{ movedCount: number }> {
      if (input.targetFolderId !== null) {
        const target = await folderRepo.findByIdForOwner(input.targetFolderId, userId);
        if (!target) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Target folder not found');
        }
      }

      if (input.folderIds.length > 0 && input.targetFolderId !== null) {
        const targetAncestors = await getBreadcrumbs(userId, input.targetFolderId);
        const ancestorIds = new Set(targetAncestors.map((b) => b.id));
        for (const folderId of input.folderIds) {
          if (folderId === input.targetFolderId || ancestorIds.has(folderId)) {
            throw new AppError(
              400,
              'FOLDER_CYCLE_DETECTED',
              'Cannot move a folder into itself or a subfolder',
            );
          }
        }
      }

      for (const fileId of input.fileIds) {
        const ownedFile = await fileRepo.findByIdForOwner(fileId, userId);
        if (!ownedFile) {
          throw new AppError(404, 'FILE_NOT_FOUND', 'One or more files were not found');
        }
      }

      for (const folderId of input.folderIds) {
        const ownedFolder = await folderRepo.findByIdForOwner(folderId, userId);
        if (!ownedFolder) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'One or more folders were not found');
        }
      }

      if (input.fileIds.length > 0) {
        await fileRepo.moveMany(input.fileIds, userId, input.targetFolderId);
      }

      if (input.folderIds.length > 0) {
        await folderRepo.moveMany(input.folderIds, userId, input.targetFolderId);
      }

      return { movedCount: input.fileIds.length + input.folderIds.length };
    },

    async copyFolder(
      userId: string,
      folderId: string,
      targetParentId?: string | null,
    ): Promise<{ folder: FolderItem; copiedFiles: number; copiedFolders: number }> {
      const source = await folderRepo.findByIdForOwner(folderId, userId);
      if (!source) {
        throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
      }

      const destParentId =
        targetParentId !== undefined ? targetParentId : (source.parentId ?? null);
      if (destParentId !== null) {
        if (destParentId === folderId) {
          throw new AppError(400, 'FOLDER_CYCLE', 'Cannot copy a folder into itself');
        }
        const target = await folderRepo.findByIdForOwner(destParentId, userId);
        if (!target) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Target parent folder not found');
        }
        let cursor: string | null = destParentId;
        const visited = new Set<string>();
        while (cursor !== null && !visited.has(cursor)) {
          visited.add(cursor);
          if (cursor === folderId) {
            throw new AppError(400, 'FOLDER_CYCLE', 'Cannot copy a folder into its own subfolder');
          }
          const node = await folderRepo.findByIdForOwner(cursor, userId);
          cursor = node?.parentId ?? null;
        }
      }

      // Sum total bytes across subtree for quota enforcement
      async function computeSubtreeBytes(currentFolderId: string): Promise<number> {
        const directFiles = await fileRepo.listReadyByOwnerInFolder(userId, currentFolderId);
        let total = directFiles.reduce((sum, f) => sum + f.sizeBytes, 0);
        const children = await folderRepo.listByParent(userId, currentFolderId);
        for (const child of children) {
          total += await computeSubtreeBytes(child.id);
        }
        return total;
      }

      const totalBytes = await computeSubtreeBytes(folderId);
      if (totalBytes > 0 && quotaService) {
        await quotaService.assertQuotaAvailable(userId, totalBytes);
      }

      let copiedFiles = 0;
      let copiedFolders = 0;

      async function copyRecursive(
        srcFolderId: string,
        newParentId: string | null,
        overrideName?: string,
      ): Promise<FolderItem> {
        const src = await folderRepo.findByIdForOwner(srcFolderId, userId);
        if (!src) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
        }
        const createdFolder = await folderRepo.create({
          ownerId: userId,
          parentId: newParentId,
          name: overrideName ?? src.name,
        });
        copiedFolders += 1;

        const childFiles = await fileRepo.listReadyByOwnerInFolder(userId, srcFolderId);
        for (const file of childFiles) {
          const destKey = buildSafeStorageKey(userId, file.name);
          if (storage?.copyObject) {
            await storage.copyObject(file.storageKey, destKey);
          }
          const createdFile = await fileRepo.create({
            ownerId: userId,
            folderId: createdFolder.id,
            name: file.name,
            storageKey: destKey,
            mimeType: file.mimeType,
            sizeBytes: file.sizeBytes,
          });
          await fileRepo.markReady(createdFile.id, file.sizeBytes);
          copiedFiles += 1;
        }

        const childFolders = await folderRepo.listByParent(userId, srcFolderId);
        for (const child of childFolders) {
          await copyRecursive(child.id, createdFolder.id);
        }

        return toFolderItem(createdFolder);
      }

      const copiedRoot = await copyRecursive(folderId, destParentId, `${source.name} (copy)`);
      if (totalBytes > 0 && quotaService) {
        await quotaService.getUsage(userId);
      }

      return { folder: copiedRoot, copiedFiles, copiedFolders };
    },
  };
}

export type FolderService = ReturnType<typeof createFolderService>;
