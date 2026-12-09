import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import type { FileRecord } from '../../db/schema/files.js';
import type { FolderRecord } from '../../db/schema/folders.js';
import type { UserRecord } from '../../db/schema/users.js';
import { signAccessToken } from '../../lib/jwt.js';
import type { FileRepository } from '../files/file.repository.js';
import { createFileRouter } from '../files/file.routes.js';
import { createFileService } from '../files/file.service.js';
import type { StorageService } from '../storage/storage.service.js';
import type { UserRepository } from '../users/user.repository.js';
import type { FolderRepository } from './folder.repository.js';
import { createFolderRouter } from './folder.routes.js';
import { createFolderService } from './folder.service.js';

function createMockContext() {
  const usersMap = new Map<string, UserRecord>();
  const foldersMap = new Map<string, FolderRecord>();
  const filesMap = new Map<string, FileRecord>();

  const owner: UserRecord = {
    id: crypto.randomUUID(),
    email: 'owner@example.com',
    name: 'Owner',
    passwordHash: 'hash',
    storageQuotaBytes: 100 * 1024 * 1024,
    storageUsedBytes: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const other: UserRecord = {
    ...owner,
    id: crypto.randomUUID(),
    email: 'other@example.com',
    name: 'Other',
  };
  usersMap.set(owner.id, owner);
  usersMap.set(other.id, other);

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
        storageQuotaBytes: 100 * 1024 * 1024,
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

  const folderRepo: FolderRepository = {
    async create(input) {
      const now = new Date();
      const rec: FolderRecord = {
        id: crypto.randomUUID(),
        ownerId: input.ownerId,
        parentId: input.parentId,
        name: input.name,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      foldersMap.set(rec.id, rec);
      return rec;
    },
    async findByIdForOwner(id, ownerId) {
      const rec = foldersMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      return rec;
    },
    async findByNameInParent(ownerId, parentId, name) {
      for (const rec of foldersMap.values()) {
        if (
          rec.ownerId === ownerId &&
          (rec.parentId ?? null) === parentId &&
          rec.name === name &&
          !rec.isDeleted
        ) {
          return rec;
        }
      }
      return null;
    },
    async listByParent(ownerId, parentId) {
      return Array.from(foldersMap.values())
        .filter((f) => f.ownerId === ownerId && (f.parentId ?? null) === parentId && !f.isDeleted)
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async listAllByOwner(ownerId) {
      return Array.from(foldersMap.values()).filter((f) => f.ownerId === ownerId && !f.isDeleted);
    },
    async rename(id, ownerId, name) {
      const rec = foldersMap.get(id);
      if (!rec || rec.ownerId !== ownerId || rec.isDeleted) return null;
      rec.name = name;
      rec.updatedAt = new Date();
      return rec;
    },
    async moveMany(ids, ownerId, targetParentId) {
      for (const id of ids) {
        const rec = foldersMap.get(id);
        if (rec && rec.ownerId === ownerId && !rec.isDeleted) {
          rec.parentId = targetParentId;
          rec.updatedAt = new Date();
        }
      }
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
        status: 'ready',
        scanStatus: 'clean',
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
    async findStalePending() {
      return [];
    },
  };

  const storage: StorageService = {
    async getPresignedUploadUrl({ key }) {
      return `https://storage.local/upload/${key}`;
    },
    async getPresignedDownloadUrl({ key }) {
      return `https://storage.local/download/${key}`;
    },
    async getPresignedPreviewUrl({ key }) {
      return `https://storage.local/preview/${key}`;
    },
    async headObject() {
      return { size: 100, contentType: 'text/plain', etag: '"e"' };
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

  const folderService = createFolderService({ folderRepo, fileRepo });
  const fileService = createFileService({ fileRepo, userRepo, storage, folderRepo });
  const app = createApp({
    folderRouter: createFolderRouter(folderService),
    fileRouter: createFileRouter(fileService),
  });

  const ownerToken = signAccessToken({ sub: owner.id, email: owner.email });
  const otherToken = signAccessToken({ sub: other.id, email: other.email });

  return { app, owner, other, ownerToken, otherToken, fileRepo };
}

describe('Folders & File Management API', () => {
  it('creates nested folders, returns breadcrumbs, and lists contents', async () => {
    const { app, ownerToken, owner, fileRepo } = createMockContext();

    const rootRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Projects' });
    expect(rootRes.status).toBe(201);
    const projectsId = rootRes.body.folder.id as string;

    // Duplicate sibling name rejected
    const dupRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Projects' });
    expect(dupRes.status).toBe(409);

    const subRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'CloudVault', parentId: projectsId });
    expect(subRes.status).toBe(201);
    const subId = subRes.body.folder.id as string;

    await fileRepo.create({
      ownerId: owner.id,
      folderId: subId,
      name: 'spec.md',
      storageKey: 'users/spec.md',
      mimeType: 'text/markdown',
      sizeBytes: 256,
    });

    const contentsRes = await request(app)
      .get(`/api/folders/${subId}/contents`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(contentsRes.status).toBe(200);
    expect(contentsRes.body.breadcrumbs).toEqual([
      { id: projectsId, name: 'Projects' },
      { id: subId, name: 'CloudVault' },
    ]);
    expect(contentsRes.body.files).toHaveLength(1);
    expect(contentsRes.body.files[0].name).toBe('spec.md');
  });

  it('renames files and folders', async () => {
    const { app, ownerToken, owner, fileRepo } = createMockContext();

    const folderRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'OldName' });
    const folderId = folderRes.body.folder.id as string;

    const renameFolderRes = await request(app)
      .patch(`/api/folders/${folderId}/rename`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'NewName' });
    expect(renameFolderRes.status).toBe(200);
    expect(renameFolderRes.body.folder.name).toBe('NewName');

    const file = await fileRepo.create({
      ownerId: owner.id,
      folderId,
      name: 'old.txt',
      storageKey: 'users/old.txt',
      mimeType: 'text/plain',
      sizeBytes: 128,
    });

    const renameFileRes = await request(app)
      .patch(`/api/files/${file.id}/rename`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'new.txt' });
    expect(renameFileRes.status).toBe(200);
    expect(renameFileRes.body.file.name).toBe('new.txt');
  });

  it('moves items and prevents folder cycles', async () => {
    const { app, ownerToken, owner, fileRepo } = createMockContext();

    const parentRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Parent' });
    const parentId = parentRes.body.folder.id as string;

    const childRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Child', parentId });
    const childId = childRes.body.folder.id as string;

    // Cannot move Parent into Child (cycle)
    const cycleRes = await request(app)
      .post('/api/folders/move')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ folderIds: [parentId], fileIds: [], targetFolderId: childId });
    expect(cycleRes.status).toBe(400);
    expect(cycleRes.body.error.code).toBe('FOLDER_CYCLE_DETECTED');

    // Move a root file into Child
    const file = await fileRepo.create({
      ownerId: owner.id,
      folderId: null,
      name: 'photo.png',
      storageKey: 'users/photo.png',
      mimeType: 'image/png',
      sizeBytes: 512,
    });

    const moveRes = await request(app)
      .post('/api/folders/move')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ fileIds: [file.id], folderIds: [], targetFolderId: childId });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.movedCount).toBe(1);

    const childContents = await request(app)
      .get(`/api/folders/${childId}/contents`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(childContents.body.files).toHaveLength(1);
    expect(childContents.body.files[0].id).toBe(file.id);
  });

  it('enforces ownership on folder contents, rename, move, and preview', async () => {
    const { app, ownerToken, otherToken, owner, fileRepo } = createMockContext();

    const folderRes = await request(app)
      .post('/api/folders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Private' });
    const folderId = folderRes.body.folder.id as string;

    const file = await fileRepo.create({
      ownerId: owner.id,
      folderId,
      name: 'secret.txt',
      storageKey: 'users/secret.txt',
      mimeType: 'text/plain',
      sizeBytes: 64,
    });

    const otherContents = await request(app)
      .get(`/api/folders/${folderId}/contents`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherContents.status).toBe(404);

    const otherRename = await request(app)
      .patch(`/api/folders/${folderId}/rename`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ name: 'Stolen' });
    expect(otherRename.status).toBe(404);

    const otherMove = await request(app)
      .post('/api/folders/move')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ fileIds: [file.id], folderIds: [], targetFolderId: null });
    expect(otherMove.status).toBe(404);

    const otherPreview = await request(app)
      .get(`/api/files/${file.id}/preview`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherPreview.status).toBe(404);

    const ownerPreview = await request(app)
      .get(`/api/files/${file.id}/preview`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerPreview.status).toBe(200);
    expect(ownerPreview.body.url).toContain('/preview/');
  });
});
