import crypto from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { apiKeys } from '../../db/schema/security.js';
import { AppError } from '../../middleware/error-handler.js';
import { hashSecurityToken } from './account-security.service.js';

export interface ApiKeyRecord {
  id: string;
  userId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface ApiKeyRepository {
  create(input: {
    userId: string;
    name: string;
    keyPrefix: string;
    keyHash: string;
  }): Promise<ApiKeyRecord>;
  listByUser(userId: string): Promise<ApiKeyRecord[]>;
  findByHash(keyHash: string): Promise<ApiKeyRecord | null>;
  revoke(id: string, userId: string): Promise<boolean>;
}

export const drizzleApiKeyRepository: ApiKeyRepository = {
  async create(input) {
    const [row] = await db.insert(apiKeys).values(input).returning();
    if (!row) throw new Error('Failed to create API key');
    return row;
  },
  async listByUser(userId) {
    return db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.userId, userId), isNull(apiKeys.revokedAt)))
      .orderBy(desc(apiKeys.createdAt));
  },
  async findByHash(keyHash) {
    const [row] = await db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
      .limit(1);
    return row ?? null;
  },
  async revoke(id, userId) {
    const rows = await db
      .update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId), isNull(apiKeys.revokedAt)))
      .returning({ id: apiKeys.id });
    return rows.length > 0;
  },
};

export function createApiKeyService(repo: ApiKeyRepository = drizzleApiKeyRepository) {
  return {
    async createKey(userId: string, name: string) {
      const rawKey = `cvk_${crypto.randomBytes(24).toString('base64url')}`;
      const keyPrefix = rawKey.slice(0, 12);
      const keyHash = hashSecurityToken(rawKey);
      const record = await repo.create({ userId, name, keyPrefix, keyHash });
      return {
        apiKey: {
          id: record.id,
          name: record.name,
          keyPrefix: record.keyPrefix,
          createdAt: record.createdAt.toISOString(),
        },
        secretKey: rawKey,
      };
    },

    async listKeys(userId: string) {
      const records = await repo.listByUser(userId);
      return {
        apiKeys: records.map((k) => ({
          id: k.id,
          name: k.name,
          keyPrefix: k.keyPrefix,
          lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
          createdAt: k.createdAt.toISOString(),
        })),
      };
    },

    async revokeKey(userId: string, keyId: string) {
      const ok = await repo.revoke(keyId, userId);
      if (!ok) {
        throw new AppError(404, 'API_KEY_NOT_FOUND', 'API key not found');
      }
      return { revoked: true as const };
    },

    async verifyRawKey(rawKey: string): Promise<{ userId: string } | null> {
      const keyHash = hashSecurityToken(rawKey);
      const record = await repo.findByHash(keyHash);
      if (!record || record.revokedAt) {
        return null;
      }
      return { userId: record.userId };
    },
  };
}

export type ApiKeyService = ReturnType<typeof createApiKeyService>;
export const defaultApiKeyService = createApiKeyService();
