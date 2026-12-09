import { eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { activityLogs } from '../../db/schema/activity.js';
import { files } from '../../db/schema/files.js';
import { folders } from '../../db/schema/folders.js';
import { shares } from '../../db/schema/shares.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../middleware/error-handler.js';
import { s3StorageService, type StorageService } from '../storage/storage.service.js';

export interface AccountExportBundle {
  exportedAt: string;
  user: {
    id: string;
    email: string;
    name: string;
    storageQuotaBytes: number;
    storageUsedBytes: number;
    createdAt: string;
  };
  folders: Array<{ id: string; name: string; parentId: string | null }>;
  files: Array<{ id: string; name: string; mimeType: string; sizeBytes: number }>;
  shares: Array<{ id: string; resourceType: string; createdAt: string }>;
  activities: Array<{ id: string; action: string; resourceName: string; createdAt: string }>;
}

export interface AccountLifecycleRepository {
  exportBundle(userId: string): Promise<AccountExportBundle | null>;
  listStorageKeys(userId: string): Promise<string[]>;
  deleteUser(userId: string): Promise<boolean>;
}

export const drizzleAccountLifecycleRepository: AccountLifecycleRepository = {
  async exportBundle(userId) {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return null;

    const [userFolders, userFiles, userShares, userActivities] = await Promise.all([
      db.select().from(folders).where(eq(folders.ownerId, userId)),
      db.select().from(files).where(eq(files.ownerId, userId)),
      db.select().from(shares).where(eq(shares.ownerId, userId)),
      db.select().from(activityLogs).where(eq(activityLogs.userId, userId)),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        storageQuotaBytes: user.storageQuotaBytes,
        storageUsedBytes: user.storageUsedBytes,
        createdAt: user.createdAt.toISOString(),
      },
      folders: userFolders.map((f) => ({ id: f.id, name: f.name, parentId: f.parentId ?? null })),
      files: userFiles.map((f) => ({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
      })),
      shares: userShares.map((s) => ({
        id: s.id,
        resourceType: s.resourceType,
        createdAt: s.createdAt.toISOString(),
      })),
      activities: userActivities.map((a) => ({
        id: a.id,
        action: a.action,
        resourceName: a.resourceName,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  },

  async listStorageKeys(userId) {
    const rows = await db
      .select({ storageKey: files.storageKey, thumbnailKey: files.thumbnailKey })
      .from(files)
      .where(eq(files.ownerId, userId));
    const keys: string[] = [];
    for (const r of rows) {
      keys.push(r.storageKey);
      if (r.thumbnailKey) keys.push(r.thumbnailKey);
    }
    return keys;
  },

  async deleteUser(userId) {
    const rows = await db.delete(users).where(eq(users.id, userId)).returning({ id: users.id });
    return rows.length > 0;
  },
};

export function createAccountLifecycleService(
  repo: AccountLifecycleRepository = drizzleAccountLifecycleRepository,
  storage: StorageService = s3StorageService,
) {
  return {
    async exportData(userId: string): Promise<AccountExportBundle> {
      const bundle = await repo.exportBundle(userId);
      if (!bundle) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      return bundle;
    },

    async deleteAccount(userId: string): Promise<{ deleted: true; deletedObjects: number }> {
      const keys = await repo.listStorageKeys(userId);
      for (const key of keys) {
        await storage.deleteObject(key).catch(() => undefined);
      }
      const ok = await repo.deleteUser(userId);
      if (!ok) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }
      return { deleted: true, deletedObjects: keys.length };
    },
  };
}

export type AccountLifecycleService = ReturnType<typeof createAccountLifecycleService>;
export const defaultAccountLifecycleService = createAccountLifecycleService();
