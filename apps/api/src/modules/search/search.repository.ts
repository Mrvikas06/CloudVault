import { type SearchFileType } from '@cloudvault/shared';
import { and, desc, eq, gte, ilike, inArray, lte, not, or } from 'drizzle-orm';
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

const DOCUMENT_MIMES = [
  'application/pdf',
  'application/json',
  'application/xml',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
];

const ARCHIVE_MIMES = [
  'application/zip',
  'application/x-zip-compressed',
  'application/gzip',
  'application/x-tar',
];

export function matchesSearchType(mimeType: string, type: SearchFileType): boolean {
  const mime = mimeType.toLowerCase();
  switch (type) {
    case 'all':
      return true;
    case 'image':
      return mime.startsWith('image/');
    case 'video':
      return mime.startsWith('video/');
    case 'audio':
      return mime.startsWith('audio/');
    case 'document':
      return mime.startsWith('text/') || DOCUMENT_MIMES.includes(mime);
    case 'archive':
      return ARCHIVE_MIMES.includes(mime);
    case 'other':
      return (
        !mime.startsWith('image/') &&
        !mime.startsWith('video/') &&
        !mime.startsWith('audio/') &&
        !mime.startsWith('text/') &&
        !DOCUMENT_MIMES.includes(mime) &&
        !ARCHIVE_MIMES.includes(mime)
      );
  }
}

export const drizzleSearchRepository: SearchRepository = {
  async searchFiles({ ownerId, q, type, from, to, limit }) {
    const conditions = [
      eq(files.ownerId, ownerId),
      eq(files.isDeleted, false),
      eq(files.status, 'ready'),
    ];
    if (q) {
      conditions.push(ilike(files.name, `%${q}%`));
    }
    if (from) {
      conditions.push(gte(files.createdAt, from));
    }
    if (to) {
      conditions.push(lte(files.createdAt, to));
    }
    if (type === 'image') {
      conditions.push(ilike(files.mimeType, 'image/%'));
    } else if (type === 'video') {
      conditions.push(ilike(files.mimeType, 'video/%'));
    } else if (type === 'audio') {
      conditions.push(ilike(files.mimeType, 'audio/%'));
    } else if (type === 'document') {
      const docCond = or(ilike(files.mimeType, 'text/%'), inArray(files.mimeType, DOCUMENT_MIMES));
      if (docCond) conditions.push(docCond);
    } else if (type === 'archive') {
      conditions.push(inArray(files.mimeType, ARCHIVE_MIMES));
    } else if (type === 'other') {
      conditions.push(
        not(ilike(files.mimeType, 'image/%')),
        not(ilike(files.mimeType, 'video/%')),
        not(ilike(files.mimeType, 'audio/%')),
        not(ilike(files.mimeType, 'text/%')),
        not(inArray(files.mimeType, [...DOCUMENT_MIMES, ...ARCHIVE_MIMES])),
      );
    }

    return db
      .select()
      .from(files)
      .where(and(...conditions))
      .orderBy(desc(files.createdAt))
      .limit(limit);
  },

  async searchFolders({ ownerId, q, from, to, limit }) {
    const conditions = [eq(folders.ownerId, ownerId), eq(folders.isDeleted, false)];
    if (q) {
      conditions.push(ilike(folders.name, `%${q}%`));
    }
    if (from) {
      conditions.push(gte(folders.createdAt, from));
    }
    if (to) {
      conditions.push(lte(folders.createdAt, to));
    }
    return db
      .select()
      .from(folders)
      .where(and(...conditions))
      .orderBy(desc(folders.createdAt))
      .limit(limit);
  },
};
