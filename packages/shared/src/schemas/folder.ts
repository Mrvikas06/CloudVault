import { z } from 'zod';
import { fileItemSchema } from './file.js';

export const folderNameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(255, 'Name must be at most 255 characters')
  .refine((v) => !/[\\/]/.test(v), 'Name cannot contain slashes');

export const folderItemSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().uuid(),
  parentId: z.string().uuid().nullable(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const folderBreadcrumbSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
});

export const createFolderSchema = z.object({
  name: folderNameSchema,
  parentId: z.string().uuid().nullable().optional(),
});

export const renameItemSchema = z.object({
  name: folderNameSchema,
});

export const moveItemsSchema = z.object({
  fileIds: z.array(z.string().uuid()).default([]),
  folderIds: z.array(z.string().uuid()).default([]),
  targetFolderId: z.string().uuid().nullable(),
});

export const folderContentsResponseSchema = z.object({
  folder: folderItemSchema.nullable(),
  breadcrumbs: z.array(folderBreadcrumbSchema),
  folders: z.array(folderItemSchema),
  files: z.array(fileItemSchema),
});

export type FolderItem = z.infer<typeof folderItemSchema>;
export type FolderBreadcrumb = z.infer<typeof folderBreadcrumbSchema>;
export type CreateFolderInput = z.infer<typeof createFolderSchema>;
export type RenameItemInput = z.infer<typeof renameItemSchema>;
export type MoveItemsInput = z.infer<typeof moveItemsSchema>;
export type FolderContentsResponse = z.infer<typeof folderContentsResponseSchema>;
