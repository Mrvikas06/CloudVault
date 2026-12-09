import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import type { FileRecord } from '../../db/schema/files.js';
import type { FolderRecord } from '../../db/schema/folders.js';
import type { ShareRecord } from '../../db/schema/shares.js';
import { signAccessToken } from '../../lib/jwt.js';
import type { FileRepository } from '../files/file.repository.js';
import type { FolderRepository } from '../folders/folder.repository.js';
import type { StorageService } from '../storage/storage.service.js';
import type { ShareAuditHooks } from './share-audit.js';
import type { ShareRepository } from './share.repository.js';
import { createShareRouter } from './share.routes.js';
import { createShareService } from './share.service.js';

function createMockContext(rateLimitMax?: number) {
  const ownerId = crypto.randomUUID();
  const otherId = crypto.randomUUID();

  const foldersMap = new Map<string, FolderRecord>();
  const filesMap = new Map<string, FileRecord>();
  const sharesMap = new Map<string, ShareRecord>();

  const rootFolder: FolderRecord = {
    id: crypto.randomUUID(),
    ownerId,
    parentId: null,
    name: 'SharedRoot',
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const subFolder: FolderRecord = {
    id: crypto.randomUUID(),
    ownerId,
    parentId: rootFolder.id,
    name: 'Nested',
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const outsideFolder: FolderRecord = {
    id: crypto.randomUUID(),
    ownerId,
    parentId: null,
    name: 'PrivateOutside',
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  foldersMap.set(rootFolder.id, rootFolder);
  foldersMap.set(subFolder.id, subFolder);
  foldersMap.set(outsideFolder.id, outsideFolder);

  const rootFile: FileRecord = {
    id: crypto.randomUUID(),
    ownerId,
    folderId: null,
    name: 'contract.pdf',
    storageKey: 'users/contract.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    status: 'ready',
    contentHash: null,
    thumbnailKey: null,
    scanStatus: 'clean',
    isQuarantined: false,
    isStarred: false,
    colorLabel: 'none',
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const nestedFile: FileRecord = {
    id: crypto.randomUUID(),
    ownerId,
    folderId: subFolder.id,
    name: 'nested.txt',
    storageKey: 'users/nested.txt',
    mimeType: 'text/plain',
    sizeBytes: 256,
    status: 'ready',
    contentHash: null,
    thumbnailKey: null,
    scanStatus: 'clean',
    isQuarantined: false,
    isStarred: false,
    colorLabel: 'none',
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const outsideFile: FileRecord = {
    id: crypto.randomUUID(),
    ownerId,
    folderId: outsideFolder.id,
    name: 'secret.txt',
    storageKey: 'users/secret.txt',
    mimeType: 'text/plain',
    sizeBytes: 128,
    status: 'ready',
    contentHash: null,
    thumbnailKey: null,
    scanStatus: 'clean',
    isQuarantined: false,
    isStarred: false,
    colorLabel: 'none',
    isDeleted: false,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  filesMap.set(rootFile.id, rootFile);
  filesMap.set(nestedFile.id, nestedFile);
  filesMap.set(outsideFile.id, outsideFile);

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
      };
      filesMap.set(rec.id, rec);
      return rec;
    },
    async findByIdForOwner(id, uid) {
      const rec = filesMap.get(id);
      if (!rec || rec.ownerId !== uid || rec.isDeleted) return null;
      return rec;
    },
    async listReadyByOwner(uid) {
      return Array.from(filesMap.values()).filter((f) => f.ownerId === uid && !f.isDeleted);
    },
    async listReadyByOwnerInFolder(uid, fid) {
      return Array.from(filesMap.values()).filter(
        (f) => f.ownerId === uid && (f.folderId ?? null) === fid && !f.isDeleted,
      );
    },
    async markReady(id, size) {
      const rec = filesMap.get(id)!;
      rec.sizeBytes = size;
      return rec;
    },
    async markFailed() {},
    async rename() {
      return null;
    },
    async moveMany() {},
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
    async findByIdForOwner(id, uid) {
      const rec = foldersMap.get(id);
      if (!rec || rec.ownerId !== uid || rec.isDeleted) return null;
      return rec;
    },
    async findByNameInParent() {
      return null;
    },
    async listByParent(uid, pid) {
      return Array.from(foldersMap.values()).filter(
        (f) => f.ownerId === uid && (f.parentId ?? null) === pid && !f.isDeleted,
      );
    },
    async listAllByOwner(uid) {
      return Array.from(foldersMap.values()).filter((f) => f.ownerId === uid && !f.isDeleted);
    },
    async rename() {
      return null;
    },
    async moveMany() {},
  };

  const shareRepo: ShareRepository = {
    async create(input) {
      const now = new Date();
      const rec: ShareRecord = {
        id: crypto.randomUUID(),
        ownerId: input.ownerId,
        resourceType: input.resourceType,
        fileId: input.fileId,
        folderId: input.folderId,
        tokenHash: input.tokenHash,
        tokenPrefix: input.tokenPrefix,
        permission: 'viewer',
        passwordHash: input.passwordHash,
        expiresAt: input.expiresAt,
        maxAccesses: input.maxAccesses,
        accessCount: 0,
        revokedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      sharesMap.set(rec.id, rec);
      return rec;
    },
    async findByTokenHash(tokenHash) {
      for (const s of sharesMap.values()) {
        if (s.tokenHash === tokenHash) return s;
      }
      return null;
    },
    async findByIdForOwner(id, uid) {
      const s = sharesMap.get(id);
      return s && s.ownerId === uid ? s : null;
    },
    async listByOwner(uid) {
      return Array.from(sharesMap.values()).filter((s) => s.ownerId === uid);
    },
    async revoke(id, uid) {
      const s = sharesMap.get(id);
      if (!s || s.ownerId !== uid || s.revokedAt) return null;
      s.revokedAt = new Date();
      return s;
    },
    async incrementAccessCount(id) {
      const s = sharesMap.get(id)!;
      s.accessCount += 1;
      return s.accessCount;
    },
  };

  const storage: StorageService = {
    async getPresignedUploadUrl() {
      return 'https://storage.local/upload';
    },
    async getPresignedDownloadUrl({ key }) {
      return `https://storage.local/download/${key}`;
    },
    async getPresignedPreviewUrl({ key }) {
      return `https://storage.local/preview/${key}`;
    },
    async headObject() {
      return null;
    },
    async deleteObject() {},
    async listObjects() {
      return [];
    },
    async createMultipartUpload() {
      return { uploadId: 'u1' };
    },
    async getPresignedPartUrl() {
      return 'https://storage.local/part';
    },
    async completeMultipartUpload() {},
    async abortMultipartUpload() {},
  };

  const audit: ShareAuditHooks = {
    onShareCreated: vi.fn(),
    onShareRevoked: vi.fn(),
    onShareAccessed: vi.fn(),
    onShareDownloaded: vi.fn(),
  };

  const shareService = createShareService({ shareRepo, fileRepo, folderRepo, storage, audit });
  const app = createApp({
    shareRouter: createShareRouter(
      shareService,
      rateLimitMax !== undefined ? { max: rateLimitMax, windowMs: 60_000 } : undefined,
    ),
  });

  const ownerToken = signAccessToken({ sub: ownerId, email: 'owner@example.com' });
  const otherToken = signAccessToken({ sub: otherId, email: 'other@example.com' });

  return {
    app,
    ownerToken,
    otherToken,
    rootFile,
    rootFolder,
    subFolder,
    nestedFile,
    outsideFolder,
    outsideFile,
    sharesMap,
    audit,
  };
}

describe('Shares API', () => {
  it('creates a share link storing only tokenHash, enforces ownership, and supports public viewer access + download', async () => {
    const { app, ownerToken, otherToken, rootFile, sharesMap, audit } = createMockContext();

    // Non-owner cannot create share
    const forbiddenCreate = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ resourceType: 'file', fileId: rootFile.id });
    expect(forbiddenCreate.status).toBe(404);

    // Owner creates share
    const createRes = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ resourceType: 'file', fileId: rootFile.id });
    expect(createRes.status).toBe(201);
    const shareToken = createRes.body.shareToken as string;
    expect(typeof shareToken).toBe('string');

    // Stored record has hash, not raw token
    const stored = Array.from(sharesMap.values())[0]!;
    expect(stored.tokenHash).not.toBe(shareToken);
    expect(audit.onShareCreated).toHaveBeenCalledTimes(1);

    // Public viewer access
    const pubRes = await request(app).get(`/api/shares/public/${shareToken}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.permission).toBe('viewer');
    expect(pubRes.body.file.name).toBe('contract.pdf');
    expect(pubRes.body.file.ownerId).toBeUndefined();
    expect(pubRes.body.file.storageKey).toBeUndefined();
    expect(audit.onShareAccessed).toHaveBeenCalledTimes(1);

    // Public download
    const dlRes = await request(app).get(`/api/shares/public/${shareToken}/download`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.body.url).toContain('/download/users/contract.pdf');
    expect(audit.onShareDownloaded).toHaveBeenCalledTimes(1);

    // Public write methods rejected
    const mutRes = await request(app).delete(`/api/shares/public/${shareToken}/file`);
    expect(mutRes.status).toBe(403);
    expect(mutRes.body.error.code).toBe('VIEWER_ONLY_SHARE');
  });

  it('enforces expiry dates and link revocation', async () => {
    const { app, ownerToken, otherToken, rootFile, sharesMap, audit } = createMockContext();

    // Past expiry rejected
    const pastRes = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        resourceType: 'file',
        fileId: rootFile.id,
        expiresAt: new Date(Date.now() - 60_000).toISOString(),
      });
    expect(pastRes.status).toBe(400);

    // Future expiry created, then simulated expired
    const createRes = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        resourceType: 'file',
        fileId: rootFile.id,
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      });
    const shareId = createRes.body.share.id as string;
    const shareToken = createRes.body.shareToken as string;
    sharesMap.get(shareId)!.expiresAt = new Date(Date.now() - 1000);

    const expiredRes = await request(app).get(`/api/shares/public/${shareToken}`);
    expect(expiredRes.status).toBe(410);
    expect(expiredRes.body.error.code).toBe('SHARE_EXPIRED');

    // Non-expired link revocation
    const activeCreate = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ resourceType: 'file', fileId: rootFile.id });
    const activeId = activeCreate.body.share.id as string;
    const activeToken = activeCreate.body.shareToken as string;

    const otherRevoke = await request(app)
      .post(`/api/shares/${activeId}/revoke`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherRevoke.status).toBe(404);

    const revokeRes = await request(app)
      .post(`/api/shares/${activeId}/revoke`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.share.revokedAt).not.toBeNull();
    expect(audit.onShareRevoked).toHaveBeenCalledTimes(1);

    const revokedAccess = await request(app).get(`/api/shares/public/${activeToken}`);
    expect(revokedAccess.status).toBe(410);
    expect(revokedAccess.body.error.code).toBe('SHARE_REVOKED');
  });

  it('protects passworded shares and enforces access limits', async () => {
    const { app, ownerToken, rootFile } = createMockContext();

    const createRes = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        resourceType: 'file',
        fileId: rootFile.id,
        password: 'vault-secret',
        maxAccesses: 2,
      });
    const shareToken = createRes.body.shareToken as string;

    // Locked response hides file details
    const lockedRes = await request(app).get(`/api/shares/public/${shareToken}`);
    expect(lockedRes.status).toBe(200);
    expect(lockedRes.body.requiresPassword).toBe(true);
    expect(lockedRes.body.file).toBeNull();

    // Wrong password rejected
    const badPass = await request(app)
      .post(`/api/shares/public/${shareToken}/verify`)
      .send({ password: 'wrong' });
    expect(badPass.status).toBe(401);

    // Correct password unlocks (access 1)
    const okPass = await request(app)
      .post(`/api/shares/public/${shareToken}/verify`)
      .send({ password: 'vault-secret' });
    expect(okPass.status).toBe(200);
    const unlockToken = okPass.body.unlockToken as string;
    expect(okPass.body.share.file.name).toBe('contract.pdf');

    // Download using unlockToken (access 2)
    const dlRes = await request(app)
      .get(`/api/shares/public/${shareToken}/download`)
      .set('X-Share-Pass', unlockToken);
    expect(dlRes.status).toBe(200);

    // 3rd access hits maxAccesses = 2
    const limitRes = await request(app)
      .get(`/api/shares/public/${shareToken}`)
      .set('X-Share-Pass', unlockToken);
    expect(limitRes.status).toBe(410);
    expect(limitRes.body.error.code).toBe('SHARE_LIMIT_REACHED');
  });

  it('allows browsing shared folder subtree while blocking outside folders and files', async () => {
    const { app, ownerToken, rootFolder, subFolder, nestedFile, outsideFolder, outsideFile } =
      createMockContext();

    const createRes = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ resourceType: 'folder', folderId: rootFolder.id });
    const shareToken = createRes.body.shareToken as string;

    // Root folder contents
    const rootRes = await request(app).get(`/api/shares/public/${shareToken}`);
    expect(rootRes.status).toBe(200);
    expect(rootRes.body.folders).toHaveLength(1);
    expect(rootRes.body.folders[0].id).toBe(subFolder.id);

    // Nested subfolder contents
    const subRes = await request(app).get(
      `/api/shares/public/${shareToken}?folderId=${subFolder.id}`,
    );
    expect(subRes.status).toBe(200);
    expect(subRes.body.files).toHaveLength(1);
    expect(subRes.body.files[0].id).toBe(nestedFile.id);

    // Download nested file
    const dlNested = await request(app).get(
      `/api/shares/public/${shareToken}/download?fileId=${nestedFile.id}`,
    );
    expect(dlNested.status).toBe(200);

    // Outside folder blocked
    const outsideFolderRes = await request(app).get(
      `/api/shares/public/${shareToken}?folderId=${outsideFolder.id}`,
    );
    expect(outsideFolderRes.status).toBe(403);

    // Outside file download blocked
    const outsideFileRes = await request(app).get(
      `/api/shares/public/${shareToken}/download?fileId=${outsideFile.id}`,
    );
    expect(outsideFileRes.status).toBe(403);
  });

  it('rate limits public share endpoints', async () => {
    const { app, ownerToken, rootFile } = createMockContext(2);
    const createRes = await request(app)
      .post('/api/shares')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ resourceType: 'file', fileId: rootFile.id });
    const shareToken = createRes.body.shareToken as string;

    await request(app).get(`/api/shares/public/${shareToken}`);
    await request(app).get(`/api/shares/public/${shareToken}`);
    const limited = await request(app).get(`/api/shares/public/${shareToken}`);

    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
