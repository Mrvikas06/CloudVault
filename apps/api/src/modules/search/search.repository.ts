import { type SearchFileType } from '@cloudvault/shared';
import { and, desc, eq, ilike } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type FileRecord, files } from '../../db/schema/files.js';
import { type FolderRecord, folders } from '../../db/schema/folders.js';

export interface SearchRepoParams {
  ownerId: string;
  q?: string;
  type: SearchFileType;
  from?: Date;
  to?: Date;
  limit: number;
}

export interface SearchRepository {
  searchFiles(params: SearchRepoParams): Promise<FileRecord[]>;
  searchFolders(params: SearchRepoParams): Promise<FolderRecord[]>;
}

export const drizzleSearchRepository: SearchRepository = {
  async searchFiles({ ownerId, q, limit }) {
    const conditions = [
      eq(files.ownerId, ownerId),
      eq(files.isDeleted, false),
      eq(files.status, 'ready'),
    ];
    if (q) {
      conditions.push(ilike(files.name, `%${q}%`));
    }
    return db
      .select()
      .from(files)
      .where(and(...conditions))
      .orderBy(desc(files.createdAt))
      .limit(limit);
  },

  async searchFolders({ ownerId, q, limit }) {
    const conditions = [eq(folders.ownerId, ownerId), eq(folders.isDeleted, false)];
    if (q) {
      conditions.push(ilike(folders.name, `%${q}%`));
    }
    return db
      .select()
      .from(folders)
      .where(and(...conditions))
      .orderBy(desc(folders.createdAt))
      .limit(limit);
  },
};
