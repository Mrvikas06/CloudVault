import { type FileVersion } from '@cloudvault/shared';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type FileVersionRecord, fileVersions } from '../../db/schema/file-versions.js';

export interface CreateVersionInput {
  fileId: string;
  ownerId: string;
  versionNumber: number;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  contentHash?: string | null;
}

export interface FileVersionRepository {
  create(input: CreateVersionInput): Promise<FileVersionRecord>;
  listByFile(fileId: string, ownerId: string): Promise<FileVersionRecord[]>;
  findById(versionId: string, fileId: string, ownerId: string): Promise<FileVersionRecord | null>;
  deleteById(versionId: string, ownerId: string): Promise<FileVersionRecord | null>;
}

export function toFileVersion(record: FileVersionRecord): FileVersion {
  return {
    id: record.id,
    fileId: record.fileId,
    versionNumber: record.versionNumber,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    contentHash: record.contentHash ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

export const drizzleFileVersionRepository: FileVersionRepository = {
  async create(input) {
    const [row] = await db
      .insert(fileVersions)
      .values({
        fileId: input.fileId,
        ownerId: input.ownerId,
        versionNumber: input.versionNumber,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        contentHash: input.contentHash ?? null,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create file version');
    }
    return row;
  },

  async listByFile(fileId, ownerId) {
    return db
      .select()
      .from(fileVersions)
      .where(and(eq(fileVersions.fileId, fileId), eq(fileVersions.ownerId, ownerId)))
      .orderBy(desc(fileVersions.versionNumber));
  },

  async findById(versionId, fileId, ownerId) {
    const [row] = await db
      .select()
      .from(fileVersions)
      .where(
        and(
          eq(fileVersions.id, versionId),
          eq(fileVersions.fileId, fileId),
          eq(fileVersions.ownerId, ownerId),
        ),
      )
      .limit(1);
    return row ?? null;
  },

  async deleteById(versionId, ownerId) {
    const [row] = await db
      .delete(fileVersions)
      .where(and(eq(fileVersions.id, versionId), eq(fileVersions.ownerId, ownerId)))
      .returning();
    return row ?? null;
  },
};
