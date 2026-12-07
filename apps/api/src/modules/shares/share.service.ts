import { type CreateShareInput, type ShareItem } from '@cloudvault/shared';
import { type ShareRecord } from '../../db/schema/shares.js';
import { AppError } from '../../middleware/error-handler.js';
import { type FileRepository } from '../files/file.repository.js';
import { type FolderRepository } from '../folders/folder.repository.js';
import { type ShareRepository, toShareItem } from './share.repository.js';
import { generateShareToken, getTokenPrefix, hashShareToken } from './share-token.js';

export interface ShareServiceDeps {
  shareRepo: ShareRepository;
  fileRepo: FileRepository;
  folderRepo: FolderRepository;
}

export function assertShareActive(share: ShareRecord): void {
  if (share.revokedAt !== null) {
    throw new AppError(410, 'SHARE_REVOKED', 'This share link has been revoked');
  }
  if (share.expiresAt !== null && share.expiresAt <= new Date()) {
    throw new AppError(410, 'SHARE_EXPIRED', 'This share link has expired');
  }
}

export function createShareService({ shareRepo, fileRepo, folderRepo }: ShareServiceDeps) {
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
        passwordHash: null,
        expiresAt,
        maxAccesses: null,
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
  };
}

export type ShareService = ReturnType<typeof createShareService>;
