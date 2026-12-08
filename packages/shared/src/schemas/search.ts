import { z } from 'zod';
import { fileItemSchema } from './file.js';
import { folderItemSchema } from './folder.js';

export const searchFileTypeSchema = z.enum([
  'all',
  'image',
  'video',
  'audio',
  'document',
  'archive',
  'other',
]);

export const searchQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  type: searchFileTypeSchema.optional().default('all'),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
});

export const searchResponseSchema = z.object({
  folders: z.array(folderItemSchema),
  files: z.array(fileItemSchema),
});

export type SearchFileType = z.infer<typeof searchFileTypeSchema>;
export type SearchQueryInput = z.infer<typeof searchQuerySchema>;
export type SearchResponse = z.infer<typeof searchResponseSchema>;
