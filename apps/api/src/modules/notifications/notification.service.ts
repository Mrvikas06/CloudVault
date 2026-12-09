import { EventEmitter } from 'node:events';
import { type NotificationItem } from '@cloudvault/shared';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type NotificationRecord, notifications } from '../../db/schema/notifications.js';

export interface NotificationRepository {
  create(input: {
    userId: string;
    type: string;
    title: string;
    body: string;
  }): Promise<NotificationRecord>;
  listByUser(userId: string, limit: number): Promise<NotificationRecord[]>;
  markRead(id: string, userId: string): Promise<boolean>;
  markAllRead(userId: string): Promise<void>;
}

export function toNotificationItem(rec: NotificationRecord): NotificationItem {
  return {
    id: rec.id,
    type: rec.type,
    title: rec.title,
    body: rec.body,
    isRead: rec.isRead,
    createdAt: rec.createdAt.toISOString(),
  };
}

export const drizzleNotificationRepository: NotificationRepository = {
  async create(input) {
    const [row] = await db.insert(notifications).values(input).returning();
    if (!row) throw new Error('Failed to create notification');
    return row;
  },
  async listByUser(userId, limit) {
    return db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);
  },
  async markRead(id, userId) {
    const rows = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .returning({ id: notifications.id });
    return rows.length > 0;
  },
  async markAllRead(userId) {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, userId));
  },
};

export function createNotificationService(
  repo: NotificationRepository = drizzleNotificationRepository,
) {
  const emitter = new EventEmitter();

  return {
    async notify(input: {
      userId: string;
      type: string;
      title: string;
      body: string;
    }): Promise<NotificationItem> {
      const rec = await repo.create(input);
      const item = toNotificationItem(rec);
      emitter.emit(`user:${input.userId}`, item);
      return item;
    },

    async listForUser(userId: string, limit = 30): Promise<{ notifications: NotificationItem[] }> {
      const records = await repo.listByUser(userId, Math.max(1, Math.min(100, limit)));
      return { notifications: records.map(toNotificationItem) };
    },

    async markAsRead(userId: string, id: string): Promise<{ read: true }> {
      await repo.markRead(id, userId);
      return { read: true };
    },

    async markAllAsRead(userId: string): Promise<{ read: true }> {
      await repo.markAllRead(userId);
      return { read: true };
    },

    subscribe(userId: string, listener: (item: NotificationItem) => void): () => void {
      const channel = `user:${userId}`;
      emitter.on(channel, listener);
      return () => emitter.off(channel, listener);
    },
  };
}

export type NotificationService = ReturnType<typeof createNotificationService>;
export const defaultNotificationService = createNotificationService();
