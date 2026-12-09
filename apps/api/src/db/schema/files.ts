import {
  bigint,
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { folders } from './folders.js';
import { users } from './users.js';

export const fileStatusEnum = pgEnum('file_status', ['pending', 'ready', 'failed']);
export const fileScanStatusEnum = pgEnum('file_scan_status', [
  'pending',
  'clean',
  'infected',
  'error',
]);

export const files = pgTable(
  'files',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    folderId: uuid('folder_id').references(() => folders.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 255 }).notNull(),
    storageKey: text('storage_key').notNull().unique(),
    mimeType: varchar('mime_type', { length: 150 }).notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    contentHash: varchar('content_hash', { length: 64 }),
    thumbnailKey: text('thumbnail_key'),
    status: fileStatusEnum('status').notNull().default('pending'),
    scanStatus: fileScanStatusEnum('scan_status').notNull().default('pending'),
    isQuarantined: boolean('is_quarantined').notNull().default(false),
    isStarred: boolean('is_starred').notNull().default(false),
    colorLabel: varchar('color_label', { length: 24 }).notNull().default('none'),
    isDeleted: boolean('is_deleted').notNull().default(false),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('files_owner_id_idx').on(table.ownerId),
    index('files_folder_id_idx').on(table.folderId),
    index('files_status_idx').on(table.status),
    index('files_name_idx').on(table.name),
    index('files_owner_deleted_created_idx').on(table.ownerId, table.isDeleted, table.createdAt),
    index('files_owner_folder_status_idx').on(
      table.ownerId,
      table.folderId,
      table.status,
      table.isDeleted,
    ),
    index('files_scan_status_idx').on(table.scanStatus, table.isQuarantined),
    index('files_owner_hash_idx').on(table.ownerId, table.contentHash),
  ],
);

export type FileRecord = typeof files.$inferSelect;
export type NewFileRecord = typeof files.$inferInsert;
