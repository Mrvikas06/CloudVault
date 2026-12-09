import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { FileRecord } from '../../db/schema/files.js';
import type { UserRecord } from '../../db/schema/users.js';
import { signAccessToken } from '../../lib/jwt.js';
import { cleanupOrphanUploads } from '../storage/orphan-cleanup.js';
import { buildSafeStorageKey, sanitizeFileName } from '../storage/storage-key.js';
import type { StorageService } from '../storage/storage.service.js';
import type { UserRepository } from '../users/user.repository.js';
import type { FileRepository } from './file.repository.js';
import { createFileRouter } from './file.routes.js';
import { createFileService } from './file.service.js';

function createMockContext() {
  const usersMap = new Map<string, UserRecord>();
  const filesMap = new Map<string, FileRecord>();
  const objectsMap = new Map<string, { size: number; contentType: string }>();

  const defaultUser: UserRecord = {
    id: crypto.randomUUID(),
    email: 'owner@example.com',
    name: 'Owner',
    passwordHash: 'hash',
    storageQuotaBytes: 10 * 1024 * 1024, // 10 MB quota for testing
    storageUsedBytes: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  usersMap.set(defaultUser.id, defaultUser);

  const otherUser: UserRecord = {
    ...defaultUser,
    id: crypto.randomUUID(),
    email: 'other@example.com',
    name: 'Other',
  };
  usersMap.set(otherUser.id, otherUser);

  const userRepo: UserRepository = {
    async findByEmail(email) {
      for (const u of usersMap.values()) {
        if (u.email === email) return u;
      }
      return null;
    },
    async findById(id) {
      return usersMap.get(id) ?? null;
    },
    async create(input) {
      const now = new Date();
      const rec: UserRecord = {
        id: crypto.randomUUID(),
        email: input.email,
        name: input.name,
        passwordHash: input.passwordHash,
        storageQuotaBytes: 10 * 1024 * 1024,
        storageUsedBytes: 0,
        createdAt: now,
        updatedAt: now,
      };
      usersMap.set(rec.id, rec);
      return rec;
    },
    async incrementStorageUsed(userId, deltaBytes) {
      const u = usersMap.get(userId);
      if (u) u.storageUsedBytes += deltaBytes;
    },
    async setStorageUsed(userId, usedBytes) {
      const u = usersMap.get(userId);
      if (u) u.storageUsedBytes = Math.max(0, usedBytes);
    },
  };

  const fileRepo: FileRepository = {
    async create(input) {
      const now = new Date();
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
        createdAt: now,
        updatedAt: now,
      };
      filesMap.set(rec.id, rec);
      return rec;
    },
    async findByIdForOwner(id, ownerId) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      return rec;
    },
    async listReadyByOwner(ownerId) {
      return Array.from(filesMap.values()).filter(
        (f) => f.ownerId === ownerId && f.status === 'ready' && !f.isDeleted,
      );
    },
    async listReadyByOwnerInFolder(ownerId, folderId) {
      return Array.from(filesMap.values()).filter(
        (f) =>
          f.ownerId === ownerId &&
          (f.folderId ?? null) === folderId &&
          f.status === 'ready' &&
          !f.isDeleted,
      );
    },
    async markReady(id, actualSizeBytes) {
      const rec = filesMap.get(id);
      if (!rec) throw new Error('Not found');
      rec.status = 'ready';
      rec.sizeBytes = actualSizeBytes;
      rec.updatedAt = new Date();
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
      rec.updatedAt = new Date();
      return rec;
    },
    async moveMany(ids, ownerId, targetFolderId) {
      for (const id of ids) {
        const rec = filesMap.get(id);
        if (rec && rec.ownerId === ownerId && !rec.isDeleted) {
          rec.folderId = targetFolderId;
          rec.updatedAt = new Date();
        }
      }
    },
    async findStalePending(olderThan) {
      return Array.from(filesMap.values()).filter(
        (f) => f.status === 'pending' && f.createdAt < olderThan,
      );
    },
  };

  const storage: StorageService = {
    async getPresignedUploadUrl({ key }) {
      return `https://storage.local/upload/${encodeURIComponent(key)}`;
    },
    async getPresignedDownloadUrl({ key }) {
      return `https://storage.local/download/${encodeURIComponent(key)}`;
    },
    async getPresignedPreviewUrl({ key }) {
      return `https://storage.local/preview/${encodeURIComponent(key)}`;
    },
    async headObject(key) {
      const obj = objectsMap.get(key);
      if (!obj) return null;
      return { size: obj.size, contentType: obj.contentType, etag: '"mock-etag"' };
    },
    async deleteObject(key) {
      objectsMap.delete(key);
    },
    async listObjects(prefix) {
      return Array.from(objectsMap.entries())
        .filter(([k]) => k.startsWith(prefix))
        .map(([key, v]) => ({ key, size: v.size, lastModified: new Date() }));
    },
    async createMultipartUpload() {
      return { uploadId: 'mock-upload-id' };
    },
    async getPresignedPartUrl({ key, partNumber }) {
      return `https://storage.local/part/${encodeURIComponent(key)}?part=${partNumber}`;
    },
    async completeMultipartUpload() {
      return;
    },
    async abortMultipartUpload() {
      return;
    },
  };

  const fileService = createFileService({ fileRepo, userRepo, storage });
  const app = createApp({ fileRouter: createFileRouter(fileService) });

  const ownerToken = signAccessToken({ sub: defaultUser.id, email: defaultUser.email });
  const otherToken = signAccessToken({ sub: otherUser.id, email: otherUser.email });

  return {
    app,
    defaultUser,
    otherUser,
    ownerToken,
    otherToken,
    filesMap,
    objectsMap,
    fileRepo,
    storage,
  };
}

describe('Storage & Files API', () => {
  it('sanitizes filenames and builds collision-free storage keys', () => {
    expect(sanitizeFileName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFileName('my report (final).pdf')).toBe('my_report__final_.pdf');
    const key = buildSafeStorageKey('user-123', '../secret.png', new Date('2026-05-01T00:00:00Z'));
    expect(key).toMatch(/^users\/user-123\/2026\/05\/[0-9a-f-]+-secret\.png$/);
  });

  it('rejects blocked file types and quota-exceeding uploads', async () => {
    const { app, ownerToken } = createMockContext();

    const blockedRes = await request(app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 1024,
      });
    expect(blockedRes.status).toBe(400);
    expect(blockedRes.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');

    const quotaRes = await request(app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'huge.zip',
        mimeType: 'application/zip',
        sizeBytes: 20 * 1024 * 1024, // > 10 MB test quota
      });
    expect(quotaRes.status).toBe(413);
    expect(quotaRes.body.error.code).toBe('QUOTA_EXCEEDED');
  });

  it('completes presign -> upload -> confirm and enforces real object size', async () => {
    const { app, ownerToken, filesMap, objectsMap, defaultUser } = createMockContext();

    const presignRes = await request(app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'notes.txt',
        mimeType: 'text/plain',
        sizeBytes: 512,
      });
    expect(presignRes.status).toBe(201);
    const fileId = presignRes.body.file.id as string;
    const record = filesMap.get(fileId)!;

    // Simulate direct browser PUT with actual size 600 bytes
    objectsMap.set(record.storageKey, { size: 600, contentType: 'text/plain' });

    const confirmRes = await request(app)
      .post('/api/files/confirm')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ fileId });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.file.status).toBe('ready');
    expect(confirmRes.body.file.sizeBytes).toBe(600);
    expect(defaultUser.storageUsedBytes).toBe(600);
  });

  it('rejects confirm if actual S3 object exceeds quota and deletes the object', async () => {
    const { app, ownerToken, filesMap, objectsMap } = createMockContext();

    const presignRes = await request(app)
      .post('/api/files/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'lied.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 100,
      });
    const fileId = presignRes.body.file.id as string;
    const record = filesMap.get(fileId)!;

    // Client actually uploaded 15 MB (> 10 MB quota)
    objectsMap.set(record.storageKey, { size: 15 * 1024 * 1024, contentType: 'application/pdf' });

    const confirmRes = await request(app)
      .post('/api/files/confirm')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ fileId });

    expect(confirmRes.status).toBe(413);
    expect(confirmRes.body.error.code).toBe('QUOTA_EXCEEDED');
    expect(objectsMap.has(record.storageKey)).toBe(false);
    expect(record.status).toBe('failed');
  });

  it('supports multipart upload init, part-url, complete, and download ownership check', async () => {
    const { app, ownerToken, otherToken, filesMap, objectsMap } = createMockContext();

    const initRes = await request(app)
      .post('/api/files/multipart/init')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'archive.zip',
        mimeType: 'application/zip',
        sizeBytes: 6 * 1024 * 1024,
      });
    expect(initRes.status).toBe(201);
    const fileId = initRes.body.file.id as string;
    const uploadId = initRes.body.uploadId as string;

    const partRes = await request(app)
      .post('/api/files/multipart/part-url')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ fileId, uploadId, partNumber: 1 });
    expect(partRes.status).toBe(200);
    expect(typeof partRes.body.url).toBe('string');

    const record = filesMap.get(fileId)!;
    objectsMap.set(record.storageKey, { size: 6 * 1024 * 1024, contentType: 'application/zip' });

    const completeRes = await request(app)
      .post('/api/files/multipart/complete')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileId,
        uploadId,
        parts: [{ partNumber: 1, etag: '"etag-1"' }],
      });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.file.status).toBe('ready');

    // Owner can download
    const dlRes = await request(app)
      .get(`/api/files/${fileId}/download`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(dlRes.status).toBe(200);
    expect(typeof dlRes.body.url).toBe('string');

    // Other user cannot download
    const forbiddenRes = await request(app)
      .get(`/api/files/${fileId}/download`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(forbiddenRes.status).toBe(404);
  });

  it('cleans up stale pending orphan uploads', async () => {
    const { fileRepo, storage, filesMap, objectsMap, defaultUser } = createMockContext();
    const record = await fileRepo.create({
      ownerId: defaultUser.id,
      name: 'stale.png',
      storageKey: 'users/stale.png',
      mimeType: 'image/png',
      sizeBytes: 1024,
    });
    record.createdAt = new Date(Date.now() - 2 * 60 * 60 * 1000);
    objectsMap.set(record.storageKey, { size: 1024, contentType: 'image/png' });

    const result = await cleanupOrphanUploads({ fileRepo, storage, olderThanMinutes: 60 });
    expect(result.cleanedCount).toBe(1);
    expect(objectsMap.has(record.storageKey)).toBe(false);
    expect(filesMap.get(record.id)?.status).toBe('failed');
  });
});
