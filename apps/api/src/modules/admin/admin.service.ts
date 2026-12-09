import { eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { files } from '../../db/schema/files.js';
import { userAccountControls } from '../../db/schema/security.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../middleware/error-handler.js';
import { s3StorageService, type StorageService } from '../storage/storage.service.js';

export interface PlatformStats {
  totalUsers: number;
  totalFiles: number;
  totalUsedBytes: number;
  quarantinedFiles: number;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string;
  storageQuotaBytes: number;
  storageUsedBytes: number;
  isAdmin: boolean;
  isSuspended: boolean;
  createdAt: string;
}

export interface AdminRepository {
  isAdmin(userId: string): Promise<boolean>;
  getStats(): Promise<PlatformStats>;
  listUsers(): Promise<AdminUserSummary[]>;
  setSuspended(userId: string, suspended: boolean): Promise<boolean>;
  setQuota(userId: string, quotaBytes: number): Promise<boolean>;
  listUserStorageKeys(userId: string): Promise<string[]>;
  deleteUser(userId: string): Promise<boolean>;
}

export const drizzleAdminRepository: AdminRepository = {
  async isAdmin(userId) {
    const [row] = await db
      .select({ isAdmin: userAccountControls.isAdmin })
      .from(userAccountControls)
      .where(eq(userAccountControls.userId, userId))
      .limit(1);
    return Boolean(row?.isAdmin);
  },

  async getStats() {
    const [uRow] = await db
      .select({
        totalUsers: sql<number>`count(*)::int`,
        totalUsedBytes: sql<number>`coalesce(sum(${users.storageUsedBytes}), 0)::bigint`,
      })
      .from(users);

    const [fRow] = await db
      .select({
        totalFiles: sql<number>`count(*)::int`,
        quarantinedFiles: sql<number>`coalesce(sum(case when ${files.isQuarantined} = true then 1 else 0 end), 0)::int`,
      })
      .from(files);

    return {
      totalUsers: Number(uRow?.totalUsers ?? 0),
      totalUsedBytes: Number(uRow?.totalUsedBytes ?? 0),
      totalFiles: Number(fRow?.totalFiles ?? 0),
      quarantinedFiles: Number(fRow?.quarantinedFiles ?? 0),
    };
  },

  async listUsers() {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        storageQuotaBytes: users.storageQuotaBytes,
        storageUsedBytes: users.storageUsedBytes,
        createdAt: users.createdAt,
        isAdmin: userAccountControls.isAdmin,
        isSuspended: userAccountControls.isSuspended,
      })
      .from(users)
      .leftJoin(userAccountControls, eq(users.id, userAccountControls.userId));

    return rows.map((r) => ({
      id: r.id,
      email: r.email,
      name: r.name,
      storageQuotaBytes: r.storageQuotaBytes,
      storageUsedBytes: r.storageUsedBytes,
      isAdmin: Boolean(r.isAdmin),
      isSuspended: Boolean(r.isSuspended),
      createdAt: r.createdAt.toISOString(),
    }));
  },

  async setSuspended(userId, suspended) {
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
    if (!existing) return false;
    await db
      .insert(userAccountControls)
      .values({ userId, isSuspended: suspended, isAdmin: false })
      .onConflictDoUpdate({
        target: userAccountControls.userId,
        set: { isSuspended: suspended, updatedAt: new Date() },
      });
    return true;
  },

  async setQuota(userId, quotaBytes) {
    const rows = await db
      .update(users)
      .set({ storageQuotaBytes: quotaBytes, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({ id: users.id });
    return rows.length > 0;
  },

  async listUserStorageKeys(userId) {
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

export interface AdminServiceDeps {
  adminRepo: AdminRepository;
  storage: StorageService;
}

export function createAdminService({ adminRepo, storage }: AdminServiceDeps) {
  async function assertAdmin(actorId: string): Promise<void> {
    const ok = await adminRepo.isAdmin(actorId);
    if (!ok) {
      throw new AppError(403, 'ADMIN_REQUIRED', 'Administrator privileges required');
    }
  }

  return {
    async getDashboardStats(actorId: string): Promise<PlatformStats> {
      await assertAdmin(actorId);
      return adminRepo.getStats();
    },

    async listUsers(actorId: string): Promise<{ users: AdminUserSummary[] }> {
      await assertAdmin(actorId);
      const list = await adminRepo.listUsers();
      return { users: list };
    },

    async setUserSuspended(
      actorId: string,
      targetUserId: string,
      suspended: boolean,
    ): Promise<{ updated: true }> {
      await assertAdmin(actorId);
      if (actorId === targetUserId) {
        throw new AppError(400, 'CANNOT_SUSPEND_SELF', 'Admin cannot suspend themselves');
      }
      const ok = await adminRepo.setSuspended(targetUserId, suspended);
      if (!ok) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      return { updated: true };
    },

    async updateUserQuota(
      actorId: string,
      targetUserId: string,
      quotaBytes: number,
    ): Promise<{ updated: true }> {
      await assertAdmin(actorId);
      const ok = await adminRepo.setQuota(targetUserId, quotaBytes);
      if (!ok) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      return { updated: true };
    },

    async deleteUser(actorId: string, targetUserId: string): Promise<{ deleted: true }> {
      await assertAdmin(actorId);
      if (actorId === targetUserId) {
        throw new AppError(400, 'CANNOT_DELETE_SELF', 'Admin cannot delete themselves');
      }
      const keys = await adminRepo.listUserStorageKeys(targetUserId);
      for (const key of keys) {
        await storage.deleteObject(key).catch(() => undefined);
      }
      const ok = await adminRepo.deleteUser(targetUserId);
      if (!ok) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      return { deleted: true };
    },
  };
}

export type AdminService = ReturnType<typeof createAdminService>;
export const defaultAdminService = createAdminService({
  adminRepo: drizzleAdminRepository,
  storage: s3StorageService,
});
