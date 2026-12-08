import { type ActivityAction, type ActivityItem } from '@cloudvault/shared';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type ActivityLogRecord, activityLogs } from '../../db/schema/activity.js';

export interface CreateActivityInput {
  userId: string;
  action: ActivityAction;
  resourceType: string;
  resourceId: string;
  resourceName: string;
  metadata?: Record<string, unknown> | null;
}

export interface ActivityRepository {
  create(input: CreateActivityInput): Promise<ActivityLogRecord>;
  listByUser(userId: string, limit: number): Promise<ActivityLogRecord[]>;
}

export function toActivityItem(record: ActivityLogRecord): ActivityItem {
  return {
    id: record.id,
    action: record.action,
    resourceType: record.resourceType,
    resourceId: record.resourceId,
    resourceName: record.resourceName,
    metadata: record.metadata ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

export const drizzleActivityRepository: ActivityRepository = {
  async create(input) {
    const [row] = await db
      .insert(activityLogs)
      .values({
        userId: input.userId,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        resourceName: input.resourceName,
        metadata: input.metadata ?? null,
      })
      .returning();
    if (!row) {
      throw new Error('Failed to create activity log');
    }
    return row;
  },

  async listByUser(userId, limit) {
    return db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.userId, userId))
      .orderBy(desc(activityLogs.createdAt))
      .limit(limit);
  },
};
