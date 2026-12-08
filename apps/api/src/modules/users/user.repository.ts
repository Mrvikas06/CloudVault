import { type User } from '@cloudvault/shared';
import { eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type UserRecord, users } from '../../db/schema/users.js';

export interface CreateUserInput {
  email: string;
  name: string;
  passwordHash: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(input: CreateUserInput): Promise<UserRecord>;
  incrementStorageUsed(userId: string, deltaBytes: number): Promise<void>;
  setStorageUsed(userId: string, usedBytes: number): Promise<void>;
}

export function toPublicUser(record: UserRecord): User {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    storageQuotaBytes: record.storageQuotaBytes,
    storageUsedBytes: record.storageUsedBytes,
    createdAt: record.createdAt.toISOString(),
  };
}

export const drizzleUserRepository: UserRepository = {
  async findByEmail(email) {
    const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  },

  async findById(id) {
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  },

  async create(input) {
    const [row] = await db
      .insert(users)
      .values({
        email: input.email,
        name: input.name,
        passwordHash: input.passwordHash,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create user');
    }
    return row;
  },

  async incrementStorageUsed(userId, deltaBytes) {
    await db
      .update(users)
      .set({
        storageUsedBytes: sql`${users.storageUsedBytes} + ${deltaBytes}`,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  },

  async setStorageUsed(userId, usedBytes) {
    await db
      .update(users)
      .set({
        storageUsedBytes: Math.max(0, usedBytes),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  },
};
