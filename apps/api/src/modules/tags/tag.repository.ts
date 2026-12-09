import { type TagItem } from '@cloudvault/shared';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type FileRecord, files } from '../../db/schema/files.js';
import { fileTags, type TagRecord, tags } from '../../db/schema/tags.js';

export interface TagRepository {
  listByOwner(ownerId: string): Promise<TagRecord[]>;
  create(ownerId: string, name: string, color: string): Promise<TagRecord>;
  findByIdForOwner(tagId: string, ownerId: string): Promise<TagRecord | null>;
  assignToFile(fileId: string, tagId: string): Promise<void>;
  unassignFromFile(fileId: string, tagId: string): Promise<void>;
  listFilesByTag(tagId: string, ownerId: string): Promise<FileRecord[]>;
}

export function toTagItem(record: TagRecord): TagItem {
  return {
    id: record.id,
    name: record.name,
    color: record.color,
    createdAt: record.createdAt.toISOString(),
  };
}

export const drizzleTagRepository: TagRepository = {
  async listByOwner(ownerId) {
    return db.select().from(tags).where(eq(tags.ownerId, ownerId)).orderBy(asc(tags.name));
  },

  async create(ownerId, name, color) {
    const [row] = await db.insert(tags).values({ ownerId, name, color }).returning();
    if (!row) {
      throw new Error('Failed to create tag');
    }
    return row;
  },

  async findByIdForOwner(tagId, ownerId) {
    const [row] = await db
      .select()
      .from(tags)
      .where(and(eq(tags.id, tagId), eq(tags.ownerId, ownerId)))
      .limit(1);
    return row ?? null;
  },

  async assignToFile(fileId, tagId) {
    await db.insert(fileTags).values({ fileId, tagId }).onConflictDoNothing();
  },

  async unassignFromFile(fileId, tagId) {
    await db.delete(fileTags).where(and(eq(fileTags.fileId, fileId), eq(fileTags.tagId, tagId)));
  },

  async listFilesByTag(tagId, ownerId) {
    const rows = await db
      .select({ file: files })
      .from(fileTags)
      .innerJoin(files, eq(fileTags.fileId, files.id))
      .where(
        and(
          eq(fileTags.tagId, tagId),
          eq(files.ownerId, ownerId),
          eq(files.status, 'ready'),
          eq(files.isDeleted, false),
        ),
      );
    return rows.map((r) => r.file);
  },
};
