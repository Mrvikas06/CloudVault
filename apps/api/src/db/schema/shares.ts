import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { files } from './files.js';
import { folders } from './folders.js';
import { users } from './users.js';

export const shareResourceTypeEnum = pgEnum('share_resource_type', ['file', 'folder']);
export const sharePermissionEnum = pgEnum('share_permission', ['viewer']);

export const shares = pgTable(
  'shares',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    resourceType: shareResourceTypeEnum('resource_type').notNull(),
    fileId: uuid('file_id').references(() => files.id, { onDelete: 'cascade' }),
    folderId: uuid('folder_id').references(() => folders.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    tokenPrefix: varchar('token_prefix', { length: 16 }).notNull(),
    permission: sharePermissionEnum('permission').notNull().default('viewer'),
    passwordHash: text('password_hash'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    maxAccesses: integer('max_accesses'),
    accessCount: integer('access_count').notNull().default(0),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('shares_owner_id_idx').on(table.ownerId),
    index('shares_owner_created_idx').on(table.ownerId, table.createdAt),
    index('shares_file_id_idx').on(table.fileId),
    index('shares_folder_id_idx').on(table.folderId),
  ],
);

export type ShareRecord = typeof shares.$inferSelect;
export type NewShareRecord = typeof shares.$inferInsert;
