import { type FileItem, type FileScanStatus } from '@cloudvault/shared';
import { and, desc, eq, inArray, isNull, lt } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type FileRecord, files } from '../../db/schema/files.js';

export interface CreateFileInput {
  ownerId: string;
  folderId?: string | null;
  name: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  contentHash?: string | null;
}

export interface FileRepository {
  create(input: CreateFileInput): Promise<FileRecord>;
  findByIdForOwner(id: string, ownerId: string): Promise<FileRecord | null>;
  listReadyByOwner(ownerId: string): Promise<FileRecord[]>;
  listReadyByOwnerInFolder(ownerId: string, folderId: string | null): Promise<FileRecord[]>;
  listStarred?(ownerId: string): Promise<FileRecord[]>;
  listRecent?(ownerId: string, limit: number): Promise<FileRecord[]>;
  setStarred?(id: string, ownerId: string, isStarred: boolean): Promise<FileRecord | null>;
  setColorLabel?(id: string, ownerId: string, colorLabel: string): Promise<FileRecord | null>;
  markReady(id: string, actualSizeBytes: number): Promise<FileRecord>;
  markFailed(id: string): Promise<void>;
  updateThumbnailKey?(id: string, thumbnailKey: string): Promise<void>;
  updateContentHash?(id: string, contentHash: string): Promise<void>;
  updateFileContent?(
    id: string,
    ownerId: string,
    data: {
      storageKey: string;
      mimeType: string;
      sizeBytes: number;
      contentHash?: string | null;
    },
  ): Promise<FileRecord | null>;
  findByContentHash?(ownerId: string, contentHash: string): Promise<FileRecord[]>;
  updateScanStatus?(id: string, scanStatus: FileScanStatus, isQuarantined?: boolean): Promise<void>;
  rename(id: string, ownerId: string, name: string): Promise<FileRecord | null>;
  moveMany(ids: string[], ownerId: string, targetFolderId: string | null): Promise<void>;
  findStalePending(olderThan: Date): Promise<FileRecord[]>;
  listAllStorageKeys?(): Promise<string[]>;
  listAllReady?(): Promise<FileRecord[]>;
}

export function toFileItem(record: FileRecord): FileItem {
  return {
    id: record.id,
    ownerId: record.ownerId,
    folderId: record.folderId ?? null,
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    contentHash: record.contentHash ?? null,
    thumbnailKey: record.thumbnailKey ?? null,
    status: record.status,
    scanStatus: record.scanStatus,
    isQuarantined: record.isQuarantined,
    isStarred: record.isStarred,
    colorLabel: record.colorLabel,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export const drizzleFileRepository: FileRepository = {
  async create(input) {
    const [row] = await db
      .insert(files)
      .values({
        ownerId: input.ownerId,
        folderId: input.folderId ?? null,
        name: input.name,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        contentHash: input.contentHash ?? null,
        status: 'pending',
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create file record');
    }
    return row;
  },

  async findByIdForOwner(id, ownerId) {
    const [row] = await db
      .select()
      .from(files)
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, false)))
      .limit(1);
    return row ?? null;
  },

  async listReadyByOwner(ownerId) {
    return db
      .select()
      .from(files)
      .where(and(eq(files.ownerId, ownerId), eq(files.status, 'ready'), eq(files.isDeleted, false)))
      .orderBy(desc(files.createdAt))
      .limit(500);
  },

  async listStarred(ownerId) {
    return db
      .select()
      .from(files)
      .where(
        and(
          eq(files.ownerId, ownerId),
          eq(files.status, 'ready'),
          eq(files.isDeleted, false),
          eq(files.isStarred, true),
        ),
      )
      .orderBy(desc(files.updatedAt))
      .limit(200);
  },

  async listRecent(ownerId, limit) {
    return db
      .select()
      .from(files)
      .where(and(eq(files.ownerId, ownerId), eq(files.status, 'ready'), eq(files.isDeleted, false)))
      .orderBy(desc(files.updatedAt))
      .limit(limit);
  },

  async setStarred(id, ownerId, isStarred) {
    const [row] = await db
      .update(files)
      .set({ isStarred, updatedAt: new Date() })
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async setColorLabel(id, ownerId, colorLabel) {
    const [row] = await db
      .update(files)
      .set({ colorLabel, updatedAt: new Date() })
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async listReadyByOwnerInFolder(ownerId, folderId) {
    const folderCond = folderId === null ? isNull(files.folderId) : eq(files.folderId, folderId);
    return db
      .select()
      .from(files)
      .where(
        and(
          eq(files.ownerId, ownerId),
          folderCond,
          eq(files.status, 'ready'),
          eq(files.isDeleted, false),
        ),
      )
      .orderBy(desc(files.createdAt))
      .limit(500);
  },

  async listStarred(ownerId) {
    return db
      .select()
      .from(files)
      .where(
        and(
          eq(files.ownerId, ownerId),
          eq(files.status, 'ready'),
          eq(files.isDeleted, false),
          eq(files.isStarred, true),
        ),
      )
      .orderBy(desc(files.updatedAt))
      .limit(200);
  },

  async listRecent(ownerId, limit) {
    return db
      .select()
      .from(files)
      .where(and(eq(files.ownerId, ownerId), eq(files.status, 'ready'), eq(files.isDeleted, false)))
      .orderBy(desc(files.updatedAt))
      .limit(limit);
  },

  async setStarred(id, ownerId, isStarred) {
    const [row] = await db
      .update(files)
      .set({ isStarred, updatedAt: new Date() })
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async setColorLabel(id, ownerId, colorLabel) {
    const [row] = await db
      .update(files)
      .set({ colorLabel, updatedAt: new Date() })
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async markReady(id, actualSizeBytes) {
    const [row] = await db
      .update(files)
      .set({
        status: 'ready',
        sizeBytes: actualSizeBytes,
        updatedAt: new Date(),
      })
      .where(eq(files.id, id))
      .returning();
    if (!row) {
      throw new Error('Failed to mark file ready');
    }
    return row;
  },

  async updateThumbnailKey(id, thumbnailKey) {
    await db.update(files).set({ thumbnailKey, updatedAt: new Date() }).where(eq(files.id, id));
  },

  async updateContentHash(id, contentHash) {
    await db.update(files).set({ contentHash, updatedAt: new Date() }).where(eq(files.id, id));
  },

  async updateFileContent(id, ownerId, data) {
    const [row] = await db
      .update(files)
      .set({
        storageKey: data.storageKey,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        contentHash: data.contentHash ?? null,
        updatedAt: new Date(),
      })
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async findByContentHash(ownerId, contentHash) {
    return db
      .select()
      .from(files)
      .where(
        and(
          eq(files.ownerId, ownerId),
          eq(files.contentHash, contentHash),
          eq(files.status, 'ready'),
          eq(files.isDeleted, false),
        ),
      );
  },

  async updateScanStatus(id, scanStatus, isQuarantined) {
    await db
      .update(files)
      .set({
        scanStatus,
        ...(isQuarantined !== undefined ? { isQuarantined } : {}),
        updatedAt: new Date(),
      })
      .where(eq(files.id, id));
  },

  async markFailed(id) {
    await db
      .update(files)
      .set({
        status: 'failed',
        updatedAt: new Date(),
      })
      .where(eq(files.id, id));
  },

  async rename(id, ownerId, name) {
    const [row] = await db
      .update(files)
      .set({ name, updatedAt: new Date() })
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async moveMany(ids, ownerId, targetFolderId) {
    if (ids.length === 0) return;
    await db
      .update(files)
      .set({ folderId: targetFolderId, updatedAt: new Date() })
      .where(and(inArray(files.id, ids), eq(files.ownerId, ownerId), eq(files.isDeleted, false)));
  },

  async findStalePending(olderThan) {
    return db
      .select()
      .from(files)
      .where(and(eq(files.status, 'pending'), lt(files.createdAt, olderThan)));
  },

  async listAllStorageKeys() {
    const rows = await db
      .select({ storageKey: files.storageKey, thumbnailKey: files.thumbnailKey })
      .from(files);
    const keys: string[] = [];
    for (const row of rows) {
      keys.push(row.storageKey);
      if (row.thumbnailKey) {
        keys.push(row.thumbnailKey);
      }
    }
    return keys;
  },

  async listAllReady() {
    return db.select().from(files).where(eq(files.status, 'ready'));
  },
};
