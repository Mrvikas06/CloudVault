import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import type { ActivityLogRecord } from '../../db/schema/activity.js';
import type { FileRecord } from '../../db/schema/files.js';
import type { FolderRecord } from '../../db/schema/folders.js';
import type { UserRecord } from '../../db/schema/users.js';
import { signAccessToken } from '../../lib/jwt.js';
import type { ActivityRepository } from '../activity/activity.repository.js';
import { createActivityRouter } from '../activity/activity.routes.js';
import { createActivityService } from '../activity/activity.service.js';
import type { FileRepository } from '../files/file.repository.js';
import { createFileRouter } from '../files/file.routes.js';
import { createFileService } from '../files/file.service.js';
import type { FolderRepository } from '../folders/folder.repository.js';
import type { SearchRepository } from '../search/search.repository.js';
import { createSearchRouter } from '../search/search.routes.js';
import { createSearchService } from '../search/search.service.js';
import type { StorageService } from '../storage/storage.service.js';
import type { TrashRepository } from '../trash/trash.repository.js';
import { createTrashRouter } from '../trash/trash.routes.js';
import { createTrashService } from '../trash/trash.service.js';
import { purgeExpiredTrash } from '../trash/auto-purge.js';
import type { UserRepository } from '../users/user.repository.js';
import type { QuotaRepository } from './quota.repository.js';
import { createQuotaRouter } from './quota.routes.js';
import { createQuotaService } from './quota.service.js';

function createPhase6Context(quotaBytes = 1000) {
  const userId = crypto.randomUUID();
  const user: UserRecord = {
    id: userId,
    email: 'quota@cloudvault.test',
    name: 'Quota User',
    passwordHash: 'hash',
    storageQuotaBytes: quotaBytes,
    storageUsedBytes: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const filesMap = new Map<string, FileRecord>();
  const foldersMap = new Map<string, FolderRecord>();
  const activities: ActivityLogRecord[] = [];
  const deletedStorageKeys: string[] = [];
  let headObjectSize = 400;

  const userRepo: UserRepository = {
    async findByEmail(email) {
      return email === user.email ? user : null;
    },
    async findById(id) {
      return id === user.id ? user : null;
    },
    async create() {
      return user;
    },
    async incrementStorageUsed(_id, deltaBytes) {
      user.storageUsedBytes += deltaBytes;
    },
    async setStorageUsed(_id, usedBytes) {
      user.storageUsedBytes = usedBytes;
    },
  };

  const quotaRepo: QuotaRepository = {
    async summarizeUserStorage(ownerId) {
      let activeBytes = 0;
      let trashedBytes = 0;
      let fileCount = 0;
      for (const file of filesMap.values()) {
        if (file.ownerId !== ownerId || file.status !== 'ready') continue;
        fileCount += 1;
        if (file.isDeleted) {
          trashedBytes += file.sizeBytes;
        } else {
          activeBytes += file.sizeBytes;
        }
      }
      return { activeBytes, trashedBytes, fileCount };
    },
  };

  const fileRepo: FileRepository = {
    async create(input) {
      const record: FileRecord = {
        id: crypto.randomUUID(),
        ownerId: input.ownerId,
        folderId: input.folderId ?? null,
        name: input.name,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        storageKey: input.storageKey,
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
      filesMap.set(record.id, record);
      return record;
    },
    async findByIdForOwner(id, ownerId) {
      const existing = filesMap.get(id);
      return existing && existing.ownerId === ownerId ? existing : null;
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
      const existing = filesMap.get(id);
      if (!existing) throw new Error('File not found');
      const updated: FileRecord = {
        ...existing,
        status: 'ready',
        sizeBytes: actualSizeBytes,
        updatedAt: new Date(),
      };
      filesMap.set(id, updated);
      return updated;
    },
    async markFailed(id) {
      const existing = filesMap.get(id);
      if (existing) {
        filesMap.set(id, { ...existing, status: 'failed', updatedAt: new Date() });
      }
    },
    async rename(id, ownerId, name) {
      const existing = filesMap.get(id);
      if (!existing || existing.ownerId !== ownerId) return null;
      const updated = { ...existing, name, updatedAt: new Date() };
      filesMap.set(id, updated);
      return updated;
    },
    async moveMany(ids, ownerId, targetFolderId) {
      for (const id of ids) {
        const existing = filesMap.get(id);
        if (existing && existing.ownerId === ownerId) {
          filesMap.set(id, { ...existing, folderId: targetFolderId });
        }
      }
    },
    async findStalePending(olderThan) {
      return [...filesMap.values()].filter(
        (f) => f.status === 'pending' && f.createdAt < olderThan,
      );
    },
  };

  const folderRepo: FolderRepository = {
    async create(input) {
      const folder: FolderRecord = {
        id: crypto.randomUUID(),
        ownerId: input.ownerId,
        parentId: input.parentId,
        name: input.name,
        isDeleted: false,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      foldersMap.set(folder.id, folder);
      return folder;
    },
    async findByIdForOwner(id, ownerId) {
      const existing = foldersMap.get(id);
      return existing && existing.ownerId === ownerId && !existing.isDeleted ? existing : null;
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
      const existing = foldersMap.get(id);
      if (!existing || existing.ownerId !== ownerId) return null;
      const updated = { ...existing, name, updatedAt: new Date() };
      foldersMap.set(id, updated);
      return updated;
    },
    async moveMany() {
      return;
    },
  };

  const trashRepo: TrashRepository = {
    async softDeleteFile(id, ownerId) {
      const existing = filesMap.get(id);
      if (!existing || existing.ownerId !== ownerId || existing.isDeleted) return null;
      const updated = { ...existing, isDeleted: true, deletedAt: new Date() };
      filesMap.set(id, updated);
      return updated;
    },
    async softDeleteFolder(id, ownerId) {
      const existing = foldersMap.get(id);
      if (!existing || existing.ownerId !== ownerId || existing.isDeleted) return null;
      const updated = { ...existing, isDeleted: true, deletedAt: new Date() };
      foldersMap.set(id, updated);
      return updated;
    },
    async listTrashedFiles(ownerId) {
      return [...filesMap.values()].filter((f) => f.ownerId === ownerId && f.isDeleted);
    },
    async listTrashedFolders(ownerId) {
      return [...foldersMap.values()].filter((f) => f.ownerId === ownerId && f.isDeleted);
    },
    async findTrashedFile(id, ownerId) {
      const existing = filesMap.get(id);
      return existing && existing.ownerId === ownerId && existing.isDeleted ? existing : null;
    },
    async findTrashedFolder(id, ownerId) {
      const existing = foldersMap.get(id);
      return existing && existing.ownerId === ownerId && existing.isDeleted ? existing : null;
    },
    async restoreFile(id, ownerId, folderId) {
      const existing = filesMap.get(id);
      if (!existing || existing.ownerId !== ownerId || !existing.isDeleted) return null;
      const updated = { ...existing, isDeleted: false, deletedAt: null, folderId };
      filesMap.set(id, updated);
      return updated;
    },
    async restoreFolder(id, ownerId, parentId) {
      const existing = foldersMap.get(id);
      if (!existing || existing.ownerId !== ownerId || !existing.isDeleted) return null;
      const updated = { ...existing, isDeleted: false, deletedAt: null, parentId };
      foldersMap.set(id, updated);
      return updated;
    },
    async hardDeleteFile(id, ownerId) {
      const existing = filesMap.get(id);
      if (!existing || existing.ownerId !== ownerId) return null;
      filesMap.delete(id);
      return existing;
    },
    async hardDeleteFolder(id, ownerId) {
      const existing = foldersMap.get(id);
      if (!existing || existing.ownerId !== ownerId) return null;
      foldersMap.delete(id);
      return existing;
    },
    async listFilesInFolderAnyState(folderId, ownerId) {
      return [...filesMap.values()].filter((f) => f.ownerId === ownerId && f.folderId === folderId);
    },
    async listFoldersInParentAnyState(parentId, ownerId) {
      return [...foldersMap.values()].filter(
        (f) => f.ownerId === ownerId && f.parentId === parentId,
      );
    },
    async findExpiredTrashedFiles(olderThan) {
      return [...filesMap.values()].filter(
        (f) => f.isDeleted && f.deletedAt && f.deletedAt < olderThan,
      );
    },
    async findExpiredTrashedFolders(olderThan) {
      return [...foldersMap.values()].filter(
        (f) => f.isDeleted && f.deletedAt && f.deletedAt < olderThan,
      );
    },
  };

  const searchRepo: SearchRepository = {
    async searchFiles(params) {
      return [...filesMap.values()]
        .filter((f) => {
          if (f.ownerId !== params.ownerId || f.isDeleted || f.status !== 'ready') return false;
          if (params.q && !f.name.toLowerCase().includes(params.q.toLowerCase())) return false;
          if (params.type === 'image' && !f.mimeType.startsWith('image/')) return false;
          if (params.type === 'document' && f.mimeType !== 'application/pdf') return false;
          if (params.from && f.createdAt < params.from) return false;
          if (params.to && f.createdAt > params.to) return false;
          return true;
        })
        .slice(0, params.limit);
    },
    async searchFolders(params) {
      return [...foldersMap.values()]
        .filter((f) => {
          if (f.ownerId !== params.ownerId || f.isDeleted) return false;
          if (params.q && !f.name.toLowerCase().includes(params.q.toLowerCase())) return false;
          return true;
        })
        .slice(0, params.limit);
    },
  };

  const activityRepo: ActivityRepository = {
    async create(input) {
      const record: ActivityLogRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        resourceName: input.resourceName,
        metadata: input.metadata ?? null,
        createdAt: new Date(),
      };
      activities.unshift(record);
      return record;
    },
    async listByUser(uid, limit) {
      return activities.filter((a) => a.userId === uid).slice(0, limit);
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
      return { size: headObjectSize, contentType: 'application/octet-stream', etag: 'etag-1' };
    },
    async deleteObject(key) {
      deletedStorageKeys.push(key);
    },
    async listObjects() {
      return [];
    },
    async createMultipartUpload() {
      return { uploadId: 'upload-1' };
    },
    async getPresignedPartUrl({ key, partNumber }) {
      return `https://s3.local/part/${key}/${partNumber}`;
    },
    async completeMultipartUpload() {
      return;
    },
    async abortMultipartUpload() {
      return;
    },
  };

  const quotaService = createQuotaService({ quotaRepo, userRepo });
  const activityService = createActivityService({ activityRepo });
  const fileService = createFileService({
    fileRepo,
    folderRepo,
    userRepo,
    storage,
    quotaService,
    activityService,
  });
  const trashService = createTrashService({
    trashRepo,
    folderRepo,
    storage,
    quotaService,
    activityService,
  });
  const searchService = createSearchService({ searchRepo });

  const app = createApp({
    quotaRouter: createQuotaRouter(quotaService),
    fileRouter: createFileRouter(fileService),
    trashRouter: createTrashRouter(trashService),
    searchRouter: createSearchRouter(searchService),
    activityRouter: createActivityRouter(activityService),
  });

  const token = signAccessToken({ sub: user.id, email: user.email });

  return {
    app,
    user,
    token,
    filesMap,
    foldersMap,
    deletedStorageKeys,
    quotaService,
    trashRepo,
    storage,
    setHeadObjectSize: (size: number) => {
      headObjectSize = size;
    },
  };
}

describe('Phase 6 – Quota, Trash, Search, and Activity', () => {
  it('enforces upload quota on presign, exact boundary, and dishonest HeadObject', async () => {
    const ctx = createPhase6Context(1000);

    // 0-byte upload rejected
    const zeroRes = await request(ctx.app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ fileName: 'empty.txt', mimeType: 'text/plain', sizeBytes: 0, folderId: null });
    expect(zeroRes.status).toBe(400);

    // Exceeding quota rejected with 413 QUOTA_EXCEEDED
    const overRes = await request(ctx.app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ fileName: 'huge.txt', mimeType: 'text/plain', sizeBytes: 1001, folderId: null });
    expect(overRes.status).toBe(413);
    expect(overRes.body.error.code).toBe('QUOTA_EXCEEDED');

    // Exact boundary upload (1000 bytes) succeeds when HeadObject agrees
    ctx.setHeadObjectSize(1000);
    const exactPresign = await request(ctx.app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ fileName: 'exact.txt', mimeType: 'text/plain', sizeBytes: 1000, folderId: null });
    expect(exactPresign.status).toBe(201);

    const completeExact = await request(ctx.app)
      .post('/api/files/confirm')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ fileId: exactPresign.body.file.id });
    expect(completeExact.status).toBe(200);

    // Quota usage reports 100%
    const quotaRes = await request(ctx.app)
      .get('/api/quota')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(quotaRes.status).toBe(200);
    expect(quotaRes.body).toMatchObject({
      usedBytes: 1000,
      quotaBytes: 1000,
      remainingBytes: 0,
      percentage: 100,
      activeBytes: 1000,
      trashedBytes: 0,
      fileCount: 1,
    });
  });

  it('rejects dishonest HeadObject size exceeding quota and deletes storage object', async () => {
    const ctx = createPhase6Context(1000);
    const presign = await request(ctx.app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ fileName: 'sneaky.txt', mimeType: 'text/plain', sizeBytes: 100, folderId: null });
    expect(presign.status).toBe(201);

    ctx.setHeadObjectSize(1500);
    const completeRes = await request(ctx.app)
      .post('/api/files/confirm')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ fileId: presign.body.file.id });

    expect(completeRes.status).toBe(413);
    expect(completeRes.body.error.code).toBe('QUOTA_EXCEEDED');
    expect(ctx.deletedStorageKeys).toHaveLength(1);
  });

  it('soft deletes, restores to root if parent trashed, and permanently deletes freeing quota', async () => {
    const ctx = createPhase6Context(1000);
    const folderId = crypto.randomUUID();
    ctx.foldersMap.set(folderId, {
      id: folderId,
      ownerId: ctx.user.id,
      parentId: null,
      name: 'Docs',
      isDeleted: true,
      deletedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const fileId = crypto.randomUUID();
    ctx.filesMap.set(fileId, {
      id: fileId,
      ownerId: ctx.user.id,
      folderId,
      name: 'report.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 600,
      storageKey: 'u/report.pdf',
      contentHash: null,
      thumbnailKey: null,
      status: 'ready',
      scanStatus: 'clean',
      isQuarantined: false,
      isStarred: false,
      colorLabel: 'none',
      isDeleted: false,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Soft delete file
    const delRes = await request(ctx.app)
      .post('/api/trash/delete')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ resourceType: 'file', id: fileId });
    expect(delRes.status).toBe(200);

    // Trashed files still count toward quota
    const quotaWhileTrashed = await request(ctx.app)
      .get('/api/quota')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(quotaWhileTrashed.body).toMatchObject({
      usedBytes: 600,
      activeBytes: 0,
      trashedBytes: 600,
    });

    // List trash includes both folder and file
    const trashList = await request(ctx.app)
      .get('/api/trash')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(trashList.status).toBe(200);
    expect(trashList.body.files).toHaveLength(1);
    expect(trashList.body.folders).toHaveLength(1);

    // Restore file -> parent folder is trashed, so file is restored to root (folderId: null)
    const restoreRes = await request(ctx.app)
      .post('/api/trash/restore')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ resourceType: 'file', id: fileId });
    expect(restoreRes.status).toBe(200);
    expect(ctx.filesMap.get(fileId)?.folderId).toBeNull();
    expect(ctx.filesMap.get(fileId)?.isDeleted).toBe(false);

    // Soft delete again and permanently delete
    await request(ctx.app)
      .post('/api/trash/delete')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ resourceType: 'file', id: fileId });

    const permDel = await request(ctx.app)
      .delete(`/api/trash/file/${fileId}`)
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(permDel.status).toBe(200);
    expect(ctx.deletedStorageKeys).toContain('u/report.pdf');

    const quotaAfterPermDel = await request(ctx.app)
      .get('/api/quota')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(quotaAfterPermDel.body.usedBytes).toBe(0);
  });

  it('auto-purges expired trash items past retention window', async () => {
    const ctx = createPhase6Context(1000);
    const oldDate = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);
    const expiredId = crypto.randomUUID();
    const recentId = crypto.randomUUID();

    ctx.filesMap.set(expiredId, {
      id: expiredId,
      ownerId: ctx.user.id,
      folderId: null,
      name: 'old.txt',
      mimeType: 'text/plain',
      sizeBytes: 250,
      storageKey: 'u/old.txt',
      contentHash: null,
      thumbnailKey: null,
      status: 'ready',
      scanStatus: 'clean',
      isQuarantined: false,
      isStarred: false,
      colorLabel: 'none',
      isDeleted: true,
      deletedAt: oldDate,
      createdAt: oldDate,
      updatedAt: oldDate,
    });
    ctx.filesMap.set(recentId, {
      id: recentId,
      ownerId: ctx.user.id,
      folderId: null,
      name: 'recent.txt',
      mimeType: 'text/plain',
      sizeBytes: 150,
      storageKey: 'u/recent.txt',
      contentHash: null,
      thumbnailKey: null,
      status: 'ready',
      scanStatus: 'clean',
      isQuarantined: false,
      isStarred: false,
      colorLabel: 'none',
      isDeleted: true,
      deletedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const spy = vi.spyOn(ctx.quotaService, 'getUsage');
    const result = await purgeExpiredTrash({
      trashRepo: ctx.trashRepo,
      storage: ctx.storage,
      quotaService: ctx.quotaService,
      retentionDays: 30,
    });

    expect(result).toEqual({ purgedFiles: 1, purgedFolders: 0 });
    expect(ctx.filesMap.has(expiredId)).toBe(false);
    expect(ctx.filesMap.has(recentId)).toBe(true);
    expect(ctx.deletedStorageKeys).toContain('u/old.txt');
    expect(spy).toHaveBeenCalledWith(ctx.user.id);
  });

  it('searches by filename, type, and date and returns activity feed', async () => {
    const ctx = createPhase6Context(5000);
    ctx.setHeadObjectSize(200);

    // Upload a file via API so activity is recorded
    const presign = await request(ctx.app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({
        fileName: 'vacation-photo.png',
        mimeType: 'image/png',
        sizeBytes: 200,
        folderId: null,
      });
    await request(ctx.app)
      .post('/api/files/confirm')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ fileId: presign.body.file.id });

    // Add a PDF file directly
    ctx.filesMap.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      ownerId: ctx.user.id,
      folderId: null,
      name: 'invoice-2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 300,
      storageKey: 'u/invoice.pdf',
      contentHash: null,
      thumbnailKey: null,
      status: 'ready',
      scanStatus: 'clean',
      isQuarantined: false,
      isStarred: false,
      colorLabel: 'none',
      isDeleted: false,
      deletedAt: null,
      createdAt: new Date('2026-01-15T10:00:00Z'),
      updatedAt: new Date('2026-01-15T10:00:00Z'),
    });

    const imgSearch = await request(ctx.app)
      .get('/api/search?q=vacation&type=image')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(imgSearch.status).toBe(200);
    expect(imgSearch.body.files).toHaveLength(1);
    expect(imgSearch.body.files[0].name).toBe('vacation-photo.png');

    const docSearch = await request(ctx.app)
      .get('/api/search?type=document&from=2026-01-01T00:00:00.000Z&to=2026-02-01T00:00:00.000Z')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(docSearch.status).toBe(200);
    expect(docSearch.body.files).toHaveLength(1);
    expect(docSearch.body.files[0].name).toBe('invoice-2026.pdf');

    const activityRes = await request(ctx.app)
      .get('/api/activity')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.activities).toHaveLength(1);
    expect(activityRes.body.activities[0]).toMatchObject({
      action: 'upload',
      resourceName: 'vacation-photo.png',
    });
  });
});
