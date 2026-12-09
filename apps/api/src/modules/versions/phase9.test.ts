import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { FileVersionRecord } from '../../db/schema/file-versions.js';
import type { FileRecord } from '../../db/schema/files.js';
import type { FolderRecord } from '../../db/schema/folders.js';
import type { TagRecord } from '../../db/schema/tags.js';
import type { UserRecord } from '../../db/schema/users.js';
import { signAccessToken } from '../../lib/jwt.js';
import type { FileRepository } from '../files/file.repository.js';
import { createFileRouter } from '../files/file.routes.js';
import { createFileService } from '../files/file.service.js';
import { createZipService } from '../files/zip.service.js';
import type { FolderRepository } from '../folders/folder.repository.js';
import { createFolderRouter } from '../folders/folder.routes.js';
import { createFolderService } from '../folders/folder.service.js';
import type { QuotaRepository } from '../quota/quota.repository.js';
import { createQuotaRouter } from '../quota/quota.routes.js';
import { createQuotaService } from '../quota/quota.service.js';
import type { StorageService } from '../storage/storage.service.js';
import type { TagRepository } from '../tags/tag.repository.js';
import { createTagRouter } from '../tags/tag.routes.js';
import { createTagService } from '../tags/tag.service.js';
import type { UserRepository } from '../users/user.repository.js';
import type { FileVersionRepository } from './version.repository.js';
import { createVersionRouter } from './version.routes.js';
import { createVersionService } from './version.service.js';

function createPhase9Context() {
  const userId = crypto.randomUUID();
  const user: UserRecord = {
    id: userId,
    email: 'power@cloudvault.app',
    name: 'Power User',
    passwordHash: 'hash',
    storageQuotaBytes: 10_000,
    storageUsedBytes: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const filesMap = new Map<string, FileRecord>();
  const foldersMap = new Map<string, FolderRecord>();
  const versionsMap = new Map<string, FileVersionRecord>();
  const tagsMap = new Map<string, TagRecord>();
  const fileTagsSet = new Set<string>();
  const objectsMap = new Map<string, Buffer>();
  const deletedKeys: string[] = [];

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
    async incrementStorageUsed(_id, delta) {
      user.storageUsedBytes += delta;
    },
    async setStorageUsed(_id, used) {
      user.storageUsedBytes = used;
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
        scanStatus: 'clean',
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
    async listStarred(ownerId) {
      return [...filesMap.values()].filter(
        (f) => f.ownerId === ownerId && f.status === 'ready' && !f.isDeleted && f.isStarred,
      );
    },
    async listRecent(ownerId, limit) {
      return [...filesMap.values()]
        .filter((f) => f.ownerId === ownerId && f.status === 'ready' && !f.isDeleted)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, limit);
    },
    async setStarred(id, ownerId, isStarred) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      rec.isStarred = isStarred;
      return rec;
    },
    async setColorLabel(id, ownerId, colorLabel) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      rec.colorLabel = colorLabel;
      return rec;
    },
    async findByContentHash(ownerId, hash) {
      return [...filesMap.values()].filter(
        (f) =>
          f.ownerId === ownerId && f.status === 'ready' && !f.isDeleted && f.contentHash === hash,
      );
    },
    async updateFileContent(id, ownerId, data) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      rec.storageKey = data.storageKey;
      rec.mimeType = data.mimeType;
      rec.sizeBytes = data.sizeBytes;
      rec.contentHash = data.contentHash ?? null;
      rec.updatedAt = new Date();
      return rec;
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
      if (!rec || rec.ownerId !== ownerId) return null;
      rec.name = name;
      return rec;
    },
    async moveMany() {
      return;
    },
  };

  const versionRepo: FileVersionRepository = {
    async create(input) {
      const rec: FileVersionRecord = {
        id: crypto.randomUUID(),
        fileId: input.fileId,
        ownerId: input.ownerId,
        versionNumber: input.versionNumber,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        contentHash: input.contentHash ?? null,
        createdAt: new Date(),
      };
      versionsMap.set(rec.id, rec);
      return rec;
    },
    async listByFile(fileId, ownerId) {
      return [...versionsMap.values()]
        .filter((v) => v.fileId === fileId && v.ownerId === ownerId)
        .sort((a, b) => b.versionNumber - a.versionNumber);
    },
    async findById(versionId, fileId, ownerId) {
      const rec = versionsMap.get(versionId);
      return rec && rec.fileId === fileId && rec.ownerId === ownerId ? rec : null;
    },
    async deleteById(versionId, ownerId) {
      const rec = versionsMap.get(versionId);
      if (!rec || rec.ownerId !== ownerId) return null;
      versionsMap.delete(versionId);
      return rec;
    },
  };

  const tagRepo: TagRepository = {
    async listByOwner(ownerId) {
      return [...tagsMap.values()].filter((t) => t.ownerId === ownerId);
    },
    async create(ownerId, name, color) {
      const rec: TagRecord = {
        id: crypto.randomUUID(),
        ownerId,
        name,
        color,
        createdAt: new Date(),
      };
      tagsMap.set(rec.id, rec);
      return rec;
    },
    async findByIdForOwner(tagId, ownerId) {
      const rec = tagsMap.get(tagId);
      return rec && rec.ownerId === ownerId ? rec : null;
    },
    async assignToFile(fileId, tagId) {
      fileTagsSet.add(`${fileId}:${tagId}`);
    },
    async unassignFromFile(fileId, tagId) {
      fileTagsSet.delete(`${fileId}:${tagId}`);
    },
    async listFilesByTag(tagId, ownerId) {
      return [...filesMap.values()].filter(
        (f) => f.ownerId === ownerId && fileTagsSet.has(`${f.id}:${tagId}`),
      );
    },
  };

  const quotaRepo: QuotaRepository = {
    async summarizeUserStorage(ownerId) {
      let activeBytes = 0;
      let fileCount = 0;
      for (const f of filesMap.values()) {
        if (f.ownerId === ownerId && f.status === 'ready' && !f.isDeleted) {
          activeBytes += f.sizeBytes;
          fileCount += 1;
        }
      }
      for (const v of versionsMap.values()) {
        if (v.ownerId === ownerId) {
          activeBytes += v.sizeBytes;
        }
      }
      return { activeBytes, trashedBytes: 0, fileCount };
    },
  };

  const storage: StorageService = {
    async getPresignedUploadUrl({ key }) {
      return `https://s3.local/up/${key}`;
    },
    async getPresignedDownloadUrl({ key }) {
      return `https://s3.local/dl/${key}`;
    },
    async getPresignedPreviewUrl({ key }) {
      return `https://s3.local/pv/${key}`;
    },
    async headObject(key) {
      const buf = objectsMap.get(key);
      if (!buf) return null;
      return { size: buf.length, contentType: 'text/plain', etag: 'e1' };
    },
    async getObjectStream(key) {
      const buf = objectsMap.get(key) ?? Buffer.from('hello');
      return Readable.from(buf);
    },
    async copyObject(src, dest) {
      const buf = objectsMap.get(src) ?? Buffer.from('copied');
      objectsMap.set(dest, buf);
    },
    async deleteObject(key) {
      deletedKeys.push(key);
      objectsMap.delete(key);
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

  const quotaService = createQuotaService({ quotaRepo, userRepo, fileRepo });
  const zipService = createZipService({ fileRepo, folderRepo, storage });
  const fileService = createFileService({
    fileRepo,
    folderRepo,
    userRepo,
    storage,
    quotaService,
  });
  const folderService = createFolderService({
    folderRepo,
    fileRepo,
    storage,
    quotaService,
  });
  const versionService = createVersionService({
    versionRepo,
    fileRepo,
    userRepo,
    storage,
    quotaService,
    maxVersionsPerFile: 2,
  });
  const tagService = createTagService({ tagRepo, fileRepo });

  const app = createApp({
    fileRouter: createFileRouter(fileService, undefined, zipService),
    folderRouter: createFolderRouter(folderService, zipService),
    versionRouter: createVersionRouter(versionService),
    tagRouter: createTagRouter(tagService),
    quotaRouter: createQuotaRouter(quotaService),
  });

  const token = signAccessToken({ sub: userId, email: user.email });
  return { app, userId, token, filesMap, foldersMap, objectsMap, deletedKeys };
}

describe('Phase 9 – Power Features', () => {
  it('supports starred, recent, duplicate, folder copy, and SHA-256 duplicate check', async () => {
    const ctx = createPhase9Context();
    const folder = await request(ctx.app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ name: 'Design', parentId: null });
    const folderId = folder.body.folder.id as string;

    const hash = crypto.createHash('sha256').update('hello-world').digest('hex');
    const fileId = crypto.randomUUID();
    ctx.objectsMap.set('u/spec.txt', Buffer.from('hello-world'));
    ctx.filesMap.set(fileId, {
      id: fileId,
      ownerId: ctx.userId,
      folderId,
      name: 'spec.txt',
      storageKey: 'u/spec.txt',
      mimeType: 'text/plain',
      sizeBytes: 11,
      contentHash: hash,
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

    // Star file & list starred
    const starRes = await request(ctx.app)
      .patch(`/api/files/${fileId}/star`)
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ isStarred: true });
    expect(starRes.status).toBe(200);
    expect(starRes.body.file.isStarred).toBe(true);

    const starredList = await request(ctx.app)
      .get('/api/files/starred')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(starredList.body.files).toHaveLength(1);

    // Recent files
    const recentRes = await request(ctx.app)
      .get('/api/files/recent')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(recentRes.status).toBe(200);
    expect(recentRes.body.files).toHaveLength(1);

    // Duplicate detection by hash
    const dupCheck = await request(ctx.app)
      .post('/api/files/duplicates/check')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ contentHash: hash });
    expect(dupCheck.status).toBe(200);
    expect(dupCheck.body.duplicates).toHaveLength(1);

    // Duplicate file & recursive folder copy
    const dupFile = await request(ctx.app)
      .post(`/api/files/${fileId}/copy`)
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({});
    expect(dupFile.status).toBe(201);
    expect(dupFile.body.file.name).toBe('spec (copy).txt');

    const copyFolder = await request(ctx.app)
      .post(`/api/folders/${folderId}/copy`)
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({});
    expect(copyFolder.status).toBe(201);
    expect(copyFolder.body.copiedFiles).toBe(2);
  });

  it('manages file versions, quota counting, restore, and automatic version limit cleanup', async () => {
    const ctx = createPhase9Context();
    const fileId = crypto.randomUUID();
    ctx.objectsMap.set('u/v0.txt', Buffer.from('v0-data'));
    ctx.filesMap.set(fileId, {
      id: fileId,
      ownerId: ctx.userId,
      folderId: null,
      name: 'doc.txt',
      storageKey: 'u/v0.txt',
      mimeType: 'text/plain',
      sizeBytes: 7,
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

    // Upload 3 new versions (maxVersionsPerFile = 2 -> oldest version should be pruned!)
    for (let i = 1; i <= 3; i += 1) {
      const presign = await request(ctx.app)
        .post(`/api/versions/${fileId}/presign`)
        .set('Authorization', `Bearer ${ctx.token}`)
        .send({ mimeType: 'text/plain', sizeBytes: 10 });
      expect(presign.status).toBe(201);
      ctx.objectsMap.set(presign.body.storageKey, Buffer.from(`version-${i}-payload`));

      const confirm = await request(ctx.app)
        .post(`/api/versions/${fileId}/confirm`)
        .set('Authorization', `Bearer ${ctx.token}`)
        .send({ storageKey: presign.body.storageKey, mimeType: 'text/plain' });
      expect(confirm.status).toBe(200);
    }

    const history = await request(ctx.app)
      .get(`/api/versions/${fileId}`)
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(history.status).toBe(200);
    expect(history.body.versions).toHaveLength(2);
    expect(ctx.deletedKeys).toContain('u/v0.txt');

    // Restore oldest remaining version
    const targetVersionId = history.body.versions[1].id as string;
    const restoreRes = await request(ctx.app)
      .post(`/api/versions/${fileId}/restore/${targetVersionId}`)
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(restoreRes.status).toBe(200);
  });

  it('supports tags, color labels, streamed zip downloads, and storage analytics', async () => {
    const ctx = createPhase9Context();
    const folderId = crypto.randomUUID();
    ctx.foldersMap.set(folderId, {
      id: folderId,
      ownerId: ctx.userId,
      parentId: null,
      name: 'Media',
      isDeleted: false,
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const fileId = crypto.randomUUID();
    ctx.objectsMap.set('u/clip.mp4', Buffer.from('video-bytes'));
    ctx.filesMap.set(fileId, {
      id: fileId,
      ownerId: ctx.userId,
      folderId,
      name: 'clip.mp4',
      storageKey: 'u/clip.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 11,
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

    // Tags & color labels
    const tagRes = await request(ctx.app)
      .post('/api/tags')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ name: 'Urgent', color: 'red' });
    expect(tagRes.status).toBe(201);
    const tagId = tagRes.body.tag.id as string;

    await request(ctx.app)
      .post('/api/tags/assign')
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ fileId, tagId });

    const taggedFiles = await request(ctx.app)
      .get(`/api/tags/${tagId}/files`)
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(taggedFiles.body.files).toHaveLength(1);

    const labelRes = await request(ctx.app)
      .patch(`/api/files/${fileId}/label`)
      .set('Authorization', `Bearer ${ctx.token}`)
      .send({ colorLabel: 'violet' });
    expect(labelRes.status).toBe(200);
    expect(labelRes.body.file.colorLabel).toBe('violet');

    // Streamed zip download (valid PK header)
    const zipRes = await request(ctx.app)
      .get(`/api/folders/${folderId}/zip`)
      .set('Authorization', `Bearer ${ctx.token}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(zipRes.status).toBe(200);
    expect(zipRes.headers['content-type']).toContain('application/zip');
    expect((zipRes.body as Buffer).subarray(0, 2).toString('ascii')).toBe('PK');

    // Storage analytics
    const analytics = await request(ctx.app)
      .get('/api/quota/analytics')
      .set('Authorization', `Bearer ${ctx.token}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.byType[0]).toMatchObject({ category: 'videos', count: 1, bytes: 11 });
    expect(analytics.body.largestFiles[0].name).toBe('clip.mp4');
  });
});
