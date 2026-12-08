import {
  type CreateShareInput,
  type PublicShareResponse,
  type ShareItem,
} from '@cloudvault/shared';
import { type FileRecord } from '../../db/schema/files.js';
import { type FolderRecord } from '../../db/schema/folders.js';
import { type ShareRecord } from '../../db/schema/shares.js';
import { hashPassword, verifyPassword } from '../../lib/password.js';
import { AppError } from '../../middleware/error-handler.js';
import { type FileRepository, toFileItem } from '../files/file.repository.js';
import { type FolderRepository, toFolderItem } from '../folders/folder.repository.js';
import { type StorageService } from '../storage/storage.service.js';
import { type ShareRepository, toShareItem } from './share.repository.js';
import { defaultShareAuditHooks, type ShareAuditHooks } from './share-audit.js';
import {
  generateShareToken,
  getTokenPrefix,
  hashShareToken,
  signShareUnlockToken,
  verifyShareUnlockToken,
} from './share-token.js';

export function toPublicFile(record: FileRecord) {
  const { ownerId: _ownerId, ...rest } = toFileItem(record);
  return rest;
}

export function toPublicFolder(record: FolderRecord) {
  const { ownerId: _ownerId, ...rest } = toFolderItem(record);
  return rest;
}

export interface ShareServiceDeps {
  shareRepo: ShareRepository;
  fileRepo: FileRepository;
  folderRepo: FolderRepository;
  storage: StorageService;
  audit?: ShareAuditHooks;
}

export function assertShareActive(share: ShareRecord): void {
  if (share.revokedAt !== null) {
    throw new AppError(410, 'SHARE_REVOKED', 'This share link has been revoked');
  }
  if (share.expiresAt !== null && share.expiresAt <= new Date()) {
    throw new AppError(410, 'SHARE_EXPIRED', 'This share link has expired');
  }
  if (share.maxAccesses !== null && share.accessCount >= share.maxAccesses) {
    throw new AppError(410, 'SHARE_LIMIT_REACHED', 'This share link has reached its access limit');
  }
}

export function assertViewerPermission(share: ShareRecord): void {
  if (share.permission !== 'viewer') {
    throw new AppError(403, 'FORBIDDEN', 'Share link only grants viewer permission');
  }
}

export function createShareService({
  shareRepo,
  fileRepo,
  folderRepo,
  storage,
  audit = defaultShareAuditHooks,
}: ShareServiceDeps) {
  async function resolveResourceName(
    ownerId: string,
    resourceType: 'file' | 'folder',
    fileId: string | null,
    folderId: string | null,
  ): Promise<string> {
    if (resourceType === 'file' && fileId) {
      const file = await fileRepo.findByIdForOwner(fileId, ownerId);
      return file?.name ?? 'Deleted file';
    }
    if (resourceType === 'folder' && folderId) {
      const folder = await folderRepo.findByIdForOwner(folderId, ownerId);
      return folder?.name ?? 'Deleted folder';
    }
    return 'Shared item';
  }

  async function isFolderInSubtree(
    ownerId: string,
    rootFolderId: string,
    candidateFolderId: string | null,
  ): Promise<boolean> {
    if (!candidateFolderId) return false;
    if (candidateFolderId === rootFolderId) return true;

    const visited = new Set<string>();
    let currentId: string | null = candidateFolderId;
    while (currentId !== null) {
      if (currentId === rootFolderId) return true;
      if (visited.has(currentId)) return false;
      visited.add(currentId);

      const folder = await folderRepo.findByIdForOwner(currentId, ownerId);
      if (!folder) return false;
      currentId = folder.parentId ?? null;
    }
    return false;
  }

  return {
    async createShare(
      userId: string,
      input: CreateShareInput,
    ): Promise<{ share: ShareItem; shareToken: string }> {
      let resourceName: string;

      if (input.resourceType === 'file') {
        const file = await fileRepo.findByIdForOwner(input.fileId!, userId);
        if (!file || file.status !== 'ready') {
          throw new AppError(404, 'FILE_NOT_FOUND', 'File not found');
        }
        resourceName = file.name;
      } else {
        const folder = await folderRepo.findByIdForOwner(input.folderId!, userId);
        if (!folder) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
        }
        resourceName = folder.name;
      }

      let expiresAt: Date | null = null;
      if (input.expiresAt) {
        expiresAt = new Date(input.expiresAt);
        if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
          throw new AppError(400, 'INVALID_EXPIRY', 'Expiry date must be in the future');
        }
      }

      const passwordHash = input.password ? await hashPassword(input.password) : null;

      const rawToken = generateShareToken();
      const tokenHash = hashShareToken(rawToken);
      const tokenPrefix = getTokenPrefix(rawToken);

      const created = await shareRepo.create({
        ownerId: userId,
        resourceType: input.resourceType,
        fileId: input.resourceType === 'file' ? input.fileId! : null,
        folderId: input.resourceType === 'folder' ? input.folderId! : null,
        tokenHash,
        tokenPrefix,
        passwordHash,
        expiresAt,
        maxAccesses: input.maxAccesses ?? null,
      });

      await audit.onShareCreated?.({
        shareId: created.id,
        ownerId: userId,
        resourceType: created.resourceType,
        resourceId: (created.fileId ?? created.folderId)!,
      });

      return {
        share: toShareItem(created, resourceName),
        shareToken: rawToken,
      };
    },

    async listShares(userId: string): Promise<{ shares: ShareItem[] }> {
      const records = await shareRepo.listByOwner(userId);
      const items = await Promise.all(
        records.map(async (rec) => {
          const name = await resolveResourceName(
            userId,
            rec.resourceType,
            rec.fileId ?? null,
            rec.folderId ?? null,
          );
          return toShareItem(rec, name);
        }),
      );
      return { shares: items };
    },

    async revokeShare(userId: string, shareId: string): Promise<{ share: ShareItem }> {
      const existing = await shareRepo.findByIdForOwner(shareId, userId);
      if (!existing) {
        throw new AppError(404, 'SHARE_NOT_FOUND', 'Share link not found');
      }

      const revoked = await shareRepo.revoke(shareId, userId);
      const target = revoked ?? existing;
      const name = await resolveResourceName(
        userId,
        target.resourceType,
        target.fileId ?? null,
        target.folderId ?? null,
      );

      await audit.onShareRevoked?.({
        shareId: target.id,
        ownerId: userId,
        resourceType: target.resourceType,
        resourceId: (target.fileId ?? target.folderId)!,
      });

      return { share: toShareItem(target, name) };
    },

    async getPublicShare(
      rawToken: string,
      unlockToken?: string,
      subFolderId?: string,
    ): Promise<PublicShareResponse> {
      const tokenHash = hashShareToken(rawToken);
      const share = await shareRepo.findByTokenHash(tokenHash);
      if (!share) {
        throw new AppError(404, 'SHARE_NOT_FOUND', 'Share link not found');
      }

      assertShareActive(share);
      assertViewerPermission(share);

      if (share.passwordHash) {
        const unlocked = Boolean(unlockToken && verifyShareUnlockToken(unlockToken, share.id));
        if (!unlocked) {
          const name = await resolveResourceName(
            share.ownerId,
            share.resourceType,
            share.fileId ?? null,
            share.folderId ?? null,
          );
          return {
            resourceType: share.resourceType,
            permission: share.permission,
            requiresPassword: true,
            resourceName: name,
            expiresAt: share.expiresAt ? share.expiresAt.toISOString() : null,
            file: null,
            folder: null,
            folders: [],
            files: [],
          };
        }
      }

      if (share.resourceType === 'file' && share.fileId) {
        const file = await fileRepo.findByIdForOwner(share.fileId, share.ownerId);
        if (!file || file.status !== 'ready') {
          throw new AppError(404, 'SHARE_NOT_FOUND', 'Shared file is no longer available');
        }
        await shareRepo.incrementAccessCount(share.id);
        await audit.onShareAccessed?.({
          shareId: share.id,
          ownerId: share.ownerId,
          resourceType: 'file',
          resourceId: file.id,
        });
        return {
          resourceType: 'file',
          permission: share.permission,
          requiresPassword: false,
          resourceName: file.name,
          expiresAt: share.expiresAt ? share.expiresAt.toISOString() : null,
          file: toPublicFile(file),
          folder: null,
          folders: [],
          files: [],
        };
      }

      if (share.resourceType === 'folder' && share.folderId) {
        const rootFolder = await folderRepo.findByIdForOwner(share.folderId, share.ownerId);
        if (!rootFolder) {
          throw new AppError(404, 'SHARE_NOT_FOUND', 'Shared folder is no longer available');
        }

        const targetFolderId = subFolderId ?? share.folderId;
        const allowed = await isFolderInSubtree(share.ownerId, share.folderId, targetFolderId);
        if (!allowed) {
          throw new AppError(403, 'FORBIDDEN', 'Folder is outside the shared scope');
        }

        const targetFolder =
          targetFolderId === share.folderId
            ? rootFolder
            : await folderRepo.findByIdForOwner(targetFolderId, share.ownerId);
        if (!targetFolder) {
          throw new AppError(404, 'FOLDER_NOT_FOUND', 'Folder not found');
        }

        const [childFolders, childFiles] = await Promise.all([
          folderRepo.listByParent(share.ownerId, targetFolder.id),
          fileRepo.listReadyByOwnerInFolder(share.ownerId, targetFolder.id),
        ]);

        await shareRepo.incrementAccessCount(share.id);
        await audit.onShareAccessed?.({
          shareId: share.id,
          ownerId: share.ownerId,
          resourceType: 'folder',
          resourceId: targetFolder.id,
        });

        return {
          resourceType: 'folder',
          permission: share.permission,
          requiresPassword: false,
          resourceName: rootFolder.name,
          expiresAt: share.expiresAt ? share.expiresAt.toISOString() : null,
          file: null,
          folder: toPublicFolder(targetFolder),
          folders: childFolders.map(toPublicFolder),
          files: childFiles.map(toPublicFile),
        };
      }

      throw new AppError(404, 'SHARE_NOT_FOUND', 'Share target not found');
    },

    async verifySharePassword(
      rawToken: string,
      password: string,
    ): Promise<{ unlockToken: string; share: PublicShareResponse }> {
      const tokenHash = hashShareToken(rawToken);
      const share = await shareRepo.findByTokenHash(tokenHash);
      if (!share) {
        throw new AppError(404, 'SHARE_NOT_FOUND', 'Share link not found');
      }

      assertShareActive(share);
      assertViewerPermission(share);

      if (share.passwordHash) {
        const valid = await verifyPassword(password, share.passwordHash);
        if (!valid) {
          throw new AppError(401, 'INVALID_SHARE_PASSWORD', 'Incorrect share password');
        }
      }

      const unlockToken = signShareUnlockToken(share.id);
      const publicPayload = await this.getPublicShare(rawToken, unlockToken);
      return { unlockToken, share: publicPayload };
    },

    async getPublicDownload(
      rawToken: string,
      unlockToken?: string,
      requestedFileId?: string,
    ): Promise<{ url: string; fileName: string; mimeType: string; sizeBytes: number }> {
      const tokenHash = hashShareToken(rawToken);
      const share = await shareRepo.findByTokenHash(tokenHash);
      if (!share) {
        throw new AppError(404, 'SHARE_NOT_FOUND', 'Share link not found');
      }

      assertShareActive(share);
      assertViewerPermission(share);

      if (share.passwordHash) {
        const unlocked = Boolean(unlockToken && verifyShareUnlockToken(unlockToken, share.id));
        if (!unlocked) {
          throw new AppError(401, 'SHARE_PASSWORD_REQUIRED', 'Password is required');
        }
      }

      let targetFileId: string;
      if (share.resourceType === 'file' && share.fileId) {
        targetFileId = share.fileId;
      } else if (share.resourceType === 'folder' && share.folderId) {
        if (!requestedFileId) {
          throw new AppError(
            400,
            'INVALID_DOWNLOAD_TARGET',
            'Specify a fileId inside the shared folder',
          );
        }
        targetFileId = requestedFileId;
      } else {
        throw new AppError(404, 'SHARE_NOT_FOUND', 'Share target not found');
      }

      const file = await fileRepo.findByIdForOwner(targetFileId, share.ownerId);
      if (!file || file.status !== 'ready') {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Shared file is no longer available');
      }
      if (file.isQuarantined || file.scanStatus === 'infected') {
        throw new AppError(403, 'FILE_QUARANTINED', 'File is quarantined due to detected malware');
      }

      if (share.resourceType === 'folder' && share.folderId) {
        const inScope = await isFolderInSubtree(
          share.ownerId,
          share.folderId,
          file.folderId ?? null,
        );
        if (!inScope) {
          throw new AppError(403, 'FORBIDDEN', 'File is outside the shared folder');
        }
      }

      const url = await storage.getPresignedDownloadUrl({
        key: file.storageKey,
        fileName: file.name,
      });

      await shareRepo.incrementAccessCount(share.id);
      await audit.onShareDownloaded?.({
        shareId: share.id,
        ownerId: share.ownerId,
        resourceType: share.resourceType,
        resourceId: (share.fileId ?? share.folderId)!,
        fileId: file.id,
      });

      return {
        url,
        fileName: file.name,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
      };
    },
  };
}

export type ShareService = ReturnType<typeof createShareService>;
