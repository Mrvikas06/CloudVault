import { type ShareItem } from '@cloudvault/shared';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type ShareRecord, shares } from '../../db/schema/shares.js';

export interface CreateShareRecordInput {
  ownerId: string;
  resourceType: 'file' | 'folder';
  fileId: string | null;
  folderId: string | null;
  tokenHash: string;
  tokenPrefix: string;
  passwordHash: string | null;
  expiresAt: Date | null;
  maxAccesses: number | null;
}

export interface ShareRepository {
  create(input: CreateShareRecordInput): Promise<ShareRecord>;
  findByTokenHash(tokenHash: string): Promise<ShareRecord | null>;
  findByIdForOwner(id: string, ownerId: string): Promise<ShareRecord | null>;
  listByOwner(ownerId: string): Promise<ShareRecord[]>;
  revoke(id: string, ownerId: string): Promise<ShareRecord | null>;
  incrementAccessCount(id: string): Promise<number>;
}

export function toShareItem(record: ShareRecord, resourceName: string): ShareItem {
  return {
    id: record.id,
    resourceType: record.resourceType,
    fileId: record.fileId ?? null,
    folderId: record.folderId ?? null,
    resourceName,
    tokenPrefix: record.tokenPrefix,
    permission: record.permission,
    hasPassword: Boolean(record.passwordHash),
    expiresAt: record.expiresAt ? record.expiresAt.toISOString() : null,
    maxAccesses: record.maxAccesses ?? null,
    accessCount: record.accessCount,
    revokedAt: record.revokedAt ? record.revokedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  };
}

export const drizzleShareRepository: ShareRepository = {
  async create(input) {
    const [row] = await db
      .insert(shares)
      .values({
        ownerId: input.ownerId,
        resourceType: input.resourceType,
        fileId: input.fileId,
        folderId: input.folderId,
        tokenHash: input.tokenHash,
        tokenPrefix: input.tokenPrefix,
        passwordHash: input.passwordHash,
        expiresAt: input.expiresAt,
        maxAccesses: input.maxAccesses,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create share link');
    }
    return row;
  },

  async findByTokenHash(tokenHash) {
    const [row] = await db.select().from(shares).where(eq(shares.tokenHash, tokenHash)).limit(1);
    return row ?? null;
  },

  async findByIdForOwner(id, ownerId) {
    const [row] = await db
      .select()
      .from(shares)
      .where(and(eq(shares.id, id), eq(shares.ownerId, ownerId)))
      .limit(1);
    return row ?? null;
  },

  async listByOwner(ownerId) {
    return db
      .select()
      .from(shares)
      .where(eq(shares.ownerId, ownerId))
      .orderBy(desc(shares.createdAt));
  },

  async revoke(id, ownerId) {
    const [row] = await db
      .update(shares)
      .set({ revokedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(shares.id, id), eq(shares.ownerId, ownerId), isNull(shares.revokedAt)))
      .returning();
    return row ?? null;
  },

  async incrementAccessCount(id) {
    const [row] = await db
      .update(shares)
      .set({
        accessCount: sql`${shares.accessCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(shares.id, id))
      .returning({ accessCount: shares.accessCount });
    return row?.accessCount ?? 0;
  },
};
