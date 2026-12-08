import { z } from 'zod';
import { fileItemSchema } from './file.js';
import { folderItemSchema } from './folder.js';

export const trashResourceTypeSchema = z.enum(['file', 'folder']);

export const trashedFileSchema = fileItemSchema.extend({
  deletedAt: z.string(),
});

export const trashedFolderSchema = folderItemSchema.extend({
  deletedAt: z.string(),
});

export const trashListResponseSchema = z.object({
  files: z.array(trashedFileSchema),
  folders: z.array(trashedFolderSchema),
});

export const trashActionSchema = z.object({
  resourceType: trashResourceTypeSchema,
  id: z.string().uuid(),
});

export type TrashResourceType = z.infer<typeof trashResourceTypeSchema>;
export type TrashedFile = z.infer<typeof trashedFileSchema>;
export type TrashedFolder = z.infer<typeof trashedFolderSchema>;
export type TrashListResponse = z.infer<typeof trashListResponseSchema>;
export type TrashActionInput = z.infer<typeof trashActionSchema>;
