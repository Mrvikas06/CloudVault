import { index, jsonb, pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const activityActionEnum = pgEnum('activity_action', [
  'upload',
  'download',
  'share',
  'revoke_share',
  'rename',
  'delete',
  'restore',
  'permanent_delete',
  'move',
  'folder_create',
]);

export const activityLogs = pgTable(
  'activity_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    action: activityActionEnum('action').notNull(),
    resourceType: varchar('resource_type', { length: 32 }).notNull(),
    resourceId: uuid('resource_id').notNull(),
    resourceName: varchar('resource_name', { length: 255 }).notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('activity_logs_user_created_idx').on(table.userId, table.createdAt)],
);

export type ActivityLogRecord = typeof activityLogs.$inferSelect;
export type NewActivityLogRecord = typeof activityLogs.$inferInsert;
