import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import type { ActivityLogRecord } from './db/schema/activity.js';
import type { FileRecord } from './db/schema/files.js';
import type { FolderRecord } from './db/schema/folders.js';
import type { RefreshTokenRecord, UserRecord } from './db/schema/users.js';
import type { ShareRecord } from './db/schema/shares.js';
import type { ActivityRepository } from './modules/activity/activity.repository.js';
import { createActivityRouter } from './modules/activity/activity.routes.js';
import { createActivityService } from './modules/activity/activity.service.js';
import type { RefreshTokenRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';
import type { FileRepository } from './modules/files/file.repository.js';
import { createFileRouter } from './modules/files/file.routes.js';
import { createFileService } from './modules/files/file.service.js';
import type { FolderRepository } from './modules/folders/folder.repository.js';
import { createFolderRouter } from './modules/folders/folder.routes.js';
import { createFolderService } from './modules/folders/folder.service.js';
import type { QuotaRepository } from './modules/quota/quota.repository.js';
import { createQuotaRouter } from './modules/quota/quota.routes.js';
import { createQuotaService } from './modules/quota/quota.service.js';
import type { SearchRepository } from './modules/search/search.repository.js';
import { createSearchRouter } from './modules/search/search.routes.js';
import { createSearchService } from './modules/search/search.service.js';
import type { ShareRepository } from './modules/shares/share.repository.js';
import { createShareRouter } from './modules/shares/share.routes.js';
import { createShareService } from './modules/shares/share.service.js';
import type { StorageService } from './modules/storage/storage.service.js';
import type { TrashRepository } from './modules/trash/trash.repository.js';
import { createTrashRouter } from './modules/trash/trash.routes.js';
import { createTrashService } from './modules/trash/trash.service.js';
import type { UserRepository } from './modules/users/user.repository.js';

function createIntegrationApp() {
  const usersMap = new Map<string, UserRecord>();
  const refreshTokensMap = new Map<string, RefreshTokenRecord>();
  const foldersMap = new Map<string, FolderRecord>();
  const filesMap = new Map<string, FileRecord>();
  const sharesMap = new Map<string, ShareRecord>();
  const activities: ActivityLogRecord[] = [];

  const userRepo: UserRepository = {
    async findByEmail(email) {
      return [...usersMap.values()].find((u) => u.email === email) ?? null;
    },
    async findById(id) {
      return usersMap.get(id) ?? null;
    },
    async create(input) {
      const user: UserRecord = {
        id: crypto.randomUUID(),
        email: input.email,
        name: input.name,
        passwordHash: input.passwordHash,
        storageQuotaBytes: 10 * 1024 * 1024,
        storageUsedBytes: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      usersMap.set(user.id, user);
      return user;
    },
    async incrementStorageUsed(id, deltaBytes) {
      const u = usersMap.get(id);
      if (u) u.storageUsedBytes += deltaBytes;
    },
    async setStorageUsed(id, usedBytes) {
      const u = usersMap.get(id);
      if (u) u.storageUsedBytes = usedBytes;
    },
  };

  const refreshRepo: RefreshTokenRepository = {
    async create(input) {
      const rec: RefreshTokenRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        tokenHash: input.tokenHash,
        familyId: input.familyId,
        expiresAt: input.expiresAt,
        revokedAt: null,
        createdAt: new Date(),
      };
      refreshTokensMap.set(rec.tokenHash, rec);
      return rec;
    },
    async findByTokenHash(tokenHash) {
      return refreshTokensMap.get(tokenHash) ?? null;
    },
    async revokeById(id) {
      for (const rec of refreshTokensMap.values()) {
        if (rec.id === id) rec.revokedAt = new Date();
      }
    },
    async revokeFamily(familyId) {
      for (const rec of refreshTokensMap.values()) {
        if (rec.familyId === familyId) rec.revokedAt = new Date();
      }
    },
    async revokeByTokenHash(tokenHash) {
      const rec = refreshTokensMap.get(tokenHash);
      if (rec) rec.revokedAt = new Date();
    },
  };

  const folderRepo: FolderRepository = {
    async create(input) {
      const rec: FolderRecord = {
        id: crypto.randomUUID(),
        ownerId: input.ownerId,
        parentId: input.parentId,
        name: input.name,
        isDeleted: false,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      foldersMap.set(rec.id, rec);
      return rec;
    },
    async findByIdForOwner(id, ownerId) {
      const rec = foldersMap.get(id);
      return rec && rec.ownerId === ownerId && !rec.isDeleted ? rec : null;
    },
    async findByNameInParent(ownerId, parentId, name) {
      return (
        [...foldersMap.values()].find(
          (f) =>
            f.ownerId === ownerId && !f.isDeleted && f.parentId === parentId && f.name === name,
        ) ?? null
      );
    },
    async listByParent(ownerId, parentId) {
      return [...foldersMap.values()].filter(
        (f) => f.ownerId === ownerId && !f.isDeleted && f.parentId === parentId,
      );
    },
    async listAllByOwner(ownerId) {
      return [...foldersMap.values()].filter((f) => f.ownerId === ownerId && !f.isDeleted);
    },
    async rename(id, ownerId, name) {
      const rec = foldersMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      rec.name = name;
      return rec;
    },
    async moveMany() {
      return;
    },
  };

  const fileRepo: FileRepository = {
    async create(input) {
      const rec: FileRecord = {
        id: crypto.randomUUID(),
        ownerId: input.ownerId,
        folderId: input.folderId ?? null,
        name: input.name,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        contentHash: input.contentHash ?? null,
        thumbnailKey: null,
        status: 'pending',
        scanStatus: 'pending',
        isQuarantined: false,
        isStarred: false,
        colorLabel: 'none',
        isDeleted: false,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      filesMap.set(rec.id, rec);
      return rec;
    },
    async findByIdForOwner(id, ownerId) {
      const rec = filesMap.get(id);
      return rec && rec.ownerId === ownerId && !rec.isDeleted ? rec : null;
    },
    async listReadyByOwner(ownerId) {
      return [...filesMap.values()].filter(
        (f) => f.ownerId === ownerId && f.status === 'ready' && !f.isDeleted,
      );
    },
    async listReadyByOwnerInFolder(ownerId, folderId) {
      return [...filesMap.values()].filter(
        (f) =>
          f.ownerId === ownerId && f.status === 'ready' && !f.isDeleted && f.folderId === folderId,
      );
    },
    async markReady(id, actualSizeBytes) {
      const rec = filesMap.get(id)!;
      rec.status = 'ready';
      rec.sizeBytes = actualSizeBytes;
      return rec;
    },
    async markFailed(id) {
      const rec = filesMap.get(id);
      if (rec) rec.status = 'failed';
    },
    async rename(id, ownerId, name) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      rec.name = name;
      return rec;
    },
    async moveMany() {
      return;
    },
    async findStalePending() {
      return [];
    },
  };

  const quotaRepo: QuotaRepository = {
    async summarizeUserStorage(ownerId) {
      let activeBytes = 0;
      let trashedBytes = 0;
      let fileCount = 0;
      for (const f of filesMap.values()) {
        if (f.ownerId !== ownerId || f.status !== 'ready') continue;
        fileCount += 1;
        if (f.isDeleted) trashedBytes += f.sizeBytes;
        else activeBytes += f.sizeBytes;
      }
      return { activeBytes, trashedBytes, fileCount };
    },
  };

  const trashRepo: TrashRepository = {
    async softDeleteFile(id, ownerId) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      rec.isDeleted = true;
      rec.deletedAt = new Date();
      return rec;
    },
    async softDeleteFolder(id, ownerId) {
      const rec = foldersMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      rec.isDeleted = true;
      rec.deletedAt = new Date();
      return rec;
    },
    async listTrashedFiles(ownerId) {
      return [...filesMap.values()].filter((f) => f.ownerId === ownerId && f.isDeleted);
    },
    async listTrashedFolders(ownerId) {
      return [...foldersMap.values()].filter((f) => f.ownerId === ownerId && f.isDeleted);
    },
    async findTrashedFile(id, ownerId) {
      const rec = filesMap.get(id);
      return rec && rec.ownerId === ownerId && rec.isDeleted ? rec : null;
    },
    async findTrashedFolder(id, ownerId) {
      const rec = foldersMap.get(id);
      return rec && rec.ownerId === ownerId && rec.isDeleted ? rec : null;
    },
    async restoreFile(id, ownerId, folderId) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== ownerId || !rec.isDeleted) return null;
      rec.isDeleted = false;
      rec.deletedAt = null;
      rec.folderId = folderId;
      return rec;
    },
    async restoreFolder(id, ownerId, parentId) {
      const rec = foldersMap.get(id);
      if (!rec || rec.ownerId !== ownerId || !rec.isDeleted) return null;
      rec.isDeleted = false;
      rec.deletedAt = null;
      rec.parentId = parentId;
      return rec;
    },
    async hardDeleteFile(id, ownerId) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== ownerId) return null;
      filesMap.delete(id);
      return rec;
    },
    async hardDeleteFolder(id, ownerId) {
      const rec = foldersMap.get(id);
      if (!rec || rec.ownerId !== ownerId) return null;
      foldersMap.delete(id);
      return rec;
    },
    async listFilesInFolderAnyState(folderId, ownerId) {
      return [...filesMap.values()].filter((f) => f.ownerId === ownerId && f.folderId === folderId);
    },
    async listFoldersInParentAnyState(parentId, ownerId) {
      return [...foldersMap.values()].filter(
        (f) => f.ownerId === ownerId && f.parentId === parentId,
      );
    },
    async findExpiredTrashedFiles() {
      return [];
    },
    async findExpiredTrashedFolders() {
      return [];
    },
  };

  const searchRepo: SearchRepository = {
    async searchFiles(params) {
      return [...filesMap.values()].filter(
        (f) =>
          f.ownerId === params.ownerId &&
          !f.isDeleted &&
          f.status === 'ready' &&
          (!params.q || f.name.toLowerCase().includes(params.q.toLowerCase())),
      );
    },
    async searchFolders(params) {
      return [...foldersMap.values()].filter(
        (f) =>
          f.ownerId === params.ownerId &&
          !f.isDeleted &&
          (!params.q || f.name.toLowerCase().includes(params.q.toLowerCase())),
      );
    },
  };

  const shareRepo: ShareRepository = {
    async create(input) {
      const rec: ShareRecord = {
        id: crypto.randomUUID(),
        ownerId: input.ownerId,
        resourceType: input.resourceType,
        fileId: input.fileId ?? null,
        folderId: input.folderId ?? null,
        tokenHash: input.tokenHash,
        tokenPrefix: input.tokenPrefix,
        permission: 'viewer',
        passwordHash: input.passwordHash ?? null,
        expiresAt: input.expiresAt ?? null,
        revokedAt: null,
        maxAccesses: input.maxAccesses ?? null,
        accessCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      sharesMap.set(rec.id, rec);
      return rec;
    },
    async findByTokenHash(hash) {
      return [...sharesMap.values()].find((s) => s.tokenHash === hash) ?? null;
    },
    async findByIdForOwner(id, ownerId) {
      const rec = sharesMap.get(id);
      return rec && rec.ownerId === ownerId ? rec : null;
    },
    async listByOwner(ownerId) {
      return [...sharesMap.values()].filter((s) => s.ownerId === ownerId);
    },
    async revoke(id, ownerId) {
      const rec = sharesMap.get(id);
      if (!rec || rec.ownerId !== ownerId) return null;
      rec.revokedAt = new Date();
      return rec;
    },
    async incrementAccessCount(id) {
      const rec = sharesMap.get(id);
      if (!rec) return 0;
      rec.accessCount += 1;
      return rec.accessCount;
    },
  };

  const activityRepo: ActivityRepository = {
    async create(input) {
      const rec: ActivityLogRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        resourceName: input.resourceName,
        metadata: input.metadata ?? null,
        createdAt: new Date(),
      };
      activities.unshift(rec);
      return rec;
    },
    async listByUser(userId, limit) {
      return activities.filter((a) => a.userId === userId).slice(0, limit);
    },
  };

  const storage: StorageService = {
    async getPresignedUploadUrl({ key }) {
      return `https://s3.local/upload/${key}`;
    },
    async getPresignedDownloadUrl({ key }) {
      return `https://s3.local/download/${key}`;
    },
    async getPresignedPreviewUrl({ key }) {
      return `https://s3.local/preview/${key}`;
    },
    async headObject() {
      return { size: 512, contentType: 'text/plain', etag: 'etag-1' };
    },
    async deleteObject() {
      return;
    },
    async listObjects() {
      return [];
    },
    async createMultipartUpload() {
      return { uploadId: 'u1' };
    },
    async getPresignedPartUrl() {
      return '';
    },
    async completeMultipartUpload() {
      return;
    },
    async abortMultipartUpload() {
      return;
    },
  };

  const activityService = createActivityService({ activityRepo });
  const quotaService = createQuotaService({ quotaRepo, userRepo });
  const authService = createAuthService({ userRepo, refreshRepo });
  const folderService = createFolderService({ folderRepo, fileRepo, activityService });
  const fileService = createFileService({
    fileRepo,
    folderRepo,
    userRepo,
    storage,
    quotaService,
    activityService,
  });
  const searchService = createSearchService({ searchRepo });
  const shareService = createShareService({
    shareRepo,
    fileRepo,
    folderRepo,
    storage,
  });
  const trashService = createTrashService({
    trashRepo,
    folderRepo,
    storage,
    quotaService,
    activityService,
  });

  return createApp({
    authRouter: createAuthRouter(authService),
    folderRouter: createFolderRouter(folderService),
    fileRouter: createFileRouter(fileService),
    quotaRouter: createQuotaRouter(quotaService),
    searchRouter: createSearchRouter(searchService),
    shareRouter: createShareRouter(shareService),
    trashRouter: createTrashRouter(trashService),
    activityRouter: createActivityRouter(activityService),
  });
}

describe('CloudVault Full API Integration Lifecycle', () => {
  it('completes register -> folder -> upload -> search -> share -> trash -> quota -> activity flow', async () => {
    const app = createIntegrationApp();

    const reg = await request(app).post('/api/auth/register').send({
      email: 'e2e@cloudvault.app',
      name: 'E2E User',
      password: 'Password123!',
    });
    expect(reg.status).toBe(201);
    const token = reg.body.accessToken as string;

    const folderRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Projects', parentId: null });
    expect(folderRes.status).toBe(201);
    const folderId = folderRes.body.folder.id as string;

    const presignRes = await request(app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fileName: 'roadmap.txt',
        mimeType: 'text/plain',
        sizeBytes: 512,
        folderId,
      });
    expect(presignRes.status).toBe(201);
    const fileId = presignRes.body.file.id as string;

    const confirmRes = await request(app)
      .post('/api/files/confirm')
      .set('Authorization', `Bearer ${token}`)
      .send({ fileId });
    expect(confirmRes.status).toBe(200);

    const searchRes = await request(app)
      .get('/api/search?q=roadmap')
      .set('Authorization', `Bearer ${token}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.files).toHaveLength(1);

    const shareRes = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${token}`)
      .send({ resourceType: 'file', fileId });
    expect(shareRes.status).toBe(201);

    const publicShare = await request(app).get(`/api/shares/public/${shareRes.body.shareToken}`);
    expect(publicShare.status).toBe(200);

    const trashRes = await request(app)
      .post('/api/trash/delete')
      .set('Authorization', `Bearer ${token}`)
      .send({ resourceType: 'file', id: fileId });
    expect(trashRes.status).toBe(200);

    const quotaRes = await request(app).get('/api/quota').set('Authorization', `Bearer ${token}`);
    expect(quotaRes.status).toBe(200);
    expect(quotaRes.body.trashedBytes).toBe(512);

    const activityRes = await request(app)
      .get('/api/activity')
      .set('Authorization', `Bearer ${token}`);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.activities.length).toBeGreaterThanOrEqual(3);
  });
});
