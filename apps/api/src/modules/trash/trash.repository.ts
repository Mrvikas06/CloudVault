import { type TrashedFile, type TrashedFolder } from '@cloudvault/shared';
import { and, desc, eq, lt } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type FileRecord, files } from '../../db/schema/files.js';
import { type FolderRecord, folders } from '../../db/schema/folders.js';

export interface TrashRepository {
  softDeleteFile(id: string, ownerId: string): Promise<FileRecord | null>;
  softDeleteFolder(id: string, ownerId: string): Promise<FolderRecord | null>;
  listTrashedFiles(ownerId: string): Promise<FileRecord[]>;
  listTrashedFolders(ownerId: string): Promise<FolderRecord[]>;
  findTrashedFile(id: string, ownerId: string): Promise<FileRecord | null>;
  findTrashedFolder(id: string, ownerId: string): Promise<FolderRecord | null>;
  restoreFile(id: string, ownerId: string, folderId: string | null): Promise<FileRecord | null>;
  restoreFolder(id: string, ownerId: string, parentId: string | null): Promise<FolderRecord | null>;
  hardDeleteFile(id: string, ownerId: string): Promise<FileRecord | null>;
  hardDeleteFolder(id: string, ownerId: string): Promise<FolderRecord | null>;
  listFilesInFolderAnyState(folderId: string, ownerId: string): Promise<FileRecord[]>;
  listFoldersInParentAnyState(parentId: string, ownerId: string): Promise<FolderRecord[]>;
  findExpiredTrashedFiles(olderThan: Date): Promise<FileRecord[]>;
  findExpiredTrashedFolders(olderThan: Date): Promise<FolderRecord[]>;
}

export function toTrashedFile(record: FileRecord): TrashedFile {
  return {
    id: record.id,
    ownerId: record.ownerId,
    folderId: record.folderId ?? null,
    name: record.name,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    status: record.status,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    deletedAt: (record.deletedAt ?? record.updatedAt).toISOString(),
  };
}

export function toTrashedFolder(record: FolderRecord): TrashedFolder {
  return {
    id: record.id,
    ownerId: record.ownerId,
    parentId: record.parentId ?? null,
    name: record.name,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    deletedAt: (record.deletedAt ?? record.updatedAt).toISOString(),
  };
}

export const drizzleTrashRepository: TrashRepository = {
  async softDeleteFile(id, ownerId) {
    const now = new Date();
    const [row] = await db
      .update(files)
      .set({ isDeleted: true, deletedAt: now, updatedAt: now })
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async softDeleteFolder(id, ownerId) {
    const now = new Date();
    const [row] = await db
      .update(folders)
      .set({ isDeleted: true, deletedAt: now, updatedAt: now })
      .where(and(eq(folders.id, id), eq(folders.ownerId, ownerId), eq(folders.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async listTrashedFiles(ownerId) {
    return db
      .select()
      .from(files)
      .where(and(eq(files.ownerId, ownerId), eq(files.isDeleted, true)))
      .orderBy(desc(files.deletedAt));
  },

  async listTrashedFolders(ownerId) {
    return db
      .select()
      .from(folders)
      .where(and(eq(folders.ownerId, ownerId), eq(folders.isDeleted, true)))
      .orderBy(desc(folders.deletedAt));
  },

  async findTrashedFile(id, ownerId) {
    const [row] = await db
      .select()
      .from(files)
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, true)))
      .limit(1);
    return row ?? null;
  },

  async findTrashedFolder(id, ownerId) {
    const [row] = await db
      .select()
      .from(folders)
      .where(and(eq(folders.id, id), eq(folders.ownerId, ownerId), eq(folders.isDeleted, true)))
      .limit(1);
    return row ?? null;
  },

  async restoreFile(id, ownerId, folderId) {
    const [row] = await db
      .update(files)
      .set({ isDeleted: false, deletedAt: null, folderId, updatedAt: new Date() })
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId), eq(files.isDeleted, true)))
      .returning();
    return row ?? null;
  },

  async restoreFolder(id, ownerId, parentId) {
    const [row] = await db
      .update(folders)
      .set({ isDeleted: false, deletedAt: null, parentId, updatedAt: new Date() })
      .where(and(eq(folders.id, id), eq(folders.ownerId, ownerId), eq(folders.isDeleted, true)))
      .returning();
    return row ?? null;
  },

  async hardDeleteFile(id, ownerId) {
    const [row] = await db
      .delete(files)
      .where(and(eq(files.id, id), eq(files.ownerId, ownerId)))
      .returning();
    return row ?? null;
  },

  async hardDeleteFolder(id, ownerId) {
    const [row] = await db
      .delete(folders)
      .where(and(eq(folders.id, id), eq(folders.ownerId, ownerId)))
      .returning();
    return row ?? null;
  },

  async listFilesInFolderAnyState(folderId, ownerId) {
    return db
      .select()
      .from(files)
      .where(and(eq(files.folderId, folderId), eq(files.ownerId, ownerId)));
  },

  async listFoldersInParentAnyState(parentId, ownerId) {
    return db
      .select()
      .from(folders)
      .where(and(eq(folders.parentId, parentId), eq(folders.ownerId, ownerId)));
  },

  async findExpiredTrashedFiles(olderThan) {
    return db
      .select()
      .from(files)
      .where(and(eq(files.isDeleted, true), lt(files.deletedAt, olderThan)));
  },

  async findExpiredTrashedFolders(olderThan) {
    return db
      .select()
      .from(folders)
      .where(and(eq(folders.isDeleted, true), lt(folders.deletedAt, olderThan)));
  },
};
