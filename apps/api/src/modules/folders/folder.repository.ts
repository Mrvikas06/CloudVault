import { type FolderItem } from '@cloudvault/shared';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type FolderRecord, folders } from '../../db/schema/folders.js';

export interface CreateFolderRecordInput {
  ownerId: string;
  parentId: string | null;
  name: string;
}

export interface FolderRepository {
  create(input: CreateFolderRecordInput): Promise<FolderRecord>;
  findByIdForOwner(id: string, ownerId: string): Promise<FolderRecord | null>;
  findByNameInParent(
    ownerId: string,
    parentId: string | null,
    name: string,
  ): Promise<FolderRecord | null>;
  listByParent(ownerId: string, parentId: string | null): Promise<FolderRecord[]>;
  listAllByOwner(ownerId: string): Promise<FolderRecord[]>;
  rename(id: string, ownerId: string, name: string): Promise<FolderRecord | null>;
  moveMany(ids: string[], ownerId: string, targetParentId: string | null): Promise<void>;
}

export function toFolderItem(record: FolderRecord): FolderItem {
  return {
    id: record.id,
    ownerId: record.ownerId,
    parentId: record.parentId ?? null,
    name: record.name,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export const drizzleFolderRepository: FolderRepository = {
  async create(input) {
    const [row] = await db
      .insert(folders)
      .values({
        ownerId: input.ownerId,
        parentId: input.parentId,
        name: input.name,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create folder');
    }
    return row;
  },

  async findByIdForOwner(id, ownerId) {
    const [row] = await db
      .select()
      .from(folders)
      .where(and(eq(folders.id, id), eq(folders.ownerId, ownerId), eq(folders.isDeleted, false)))
      .limit(1);
    return row ?? null;
  },

  async findByNameInParent(ownerId, parentId, name) {
    const parentCond =
      parentId === null ? isNull(folders.parentId) : eq(folders.parentId, parentId);
    const [row] = await db
      .select()
      .from(folders)
      .where(
        and(
          eq(folders.ownerId, ownerId),
          parentCond,
          eq(folders.name, name),
          eq(folders.isDeleted, false),
        ),
      )
      .limit(1);
    return row ?? null;
  },

  async listByParent(ownerId, parentId) {
    const parentCond =
      parentId === null ? isNull(folders.parentId) : eq(folders.parentId, parentId);
    return db
      .select()
      .from(folders)
      .where(and(eq(folders.ownerId, ownerId), parentCond, eq(folders.isDeleted, false)))
      .orderBy(asc(folders.name));
  },

  async listAllByOwner(ownerId) {
    return db
      .select()
      .from(folders)
      .where(and(eq(folders.ownerId, ownerId), eq(folders.isDeleted, false)))
      .orderBy(asc(folders.name));
  },

  async rename(id, ownerId, name) {
    const [row] = await db
      .update(folders)
      .set({ name, updatedAt: new Date() })
      .where(and(eq(folders.id, id), eq(folders.ownerId, ownerId), eq(folders.isDeleted, false)))
      .returning();
    return row ?? null;
  },

  async moveMany(ids, ownerId, targetParentId) {
    if (ids.length === 0) return;
    await db
      .update(folders)
      .set({ parentId: targetParentId, updatedAt: new Date() })
      .where(
        and(inArray(folders.id, ids), eq(folders.ownerId, ownerId), eq(folders.isDeleted, false)),
      );
  },
};
