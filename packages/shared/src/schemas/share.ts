import { z } from 'zod';
import { fileItemSchema } from './file.js';
import { folderItemSchema } from './folder.js';

export const shareResourceTypeSchema = z.enum(['file', 'folder']);
export const sharePermissionSchema = z.enum(['viewer']);

export const shareItemSchema = z.object({
  id: z.string().uuid(),
  resourceType: shareResourceTypeSchema,
  fileId: z.string().uuid().nullable(),
  folderId: z.string().uuid().nullable(),
  resourceName: z.string(),
  tokenPrefix: z.string(),
  permission: sharePermissionSchema,
  hasPassword: z.boolean(),
  expiresAt: z.string().nullable(),
  maxAccesses: z.number().int().positive().nullable(),
  accessCount: z.number().int().nonnegative(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
});

export const createShareSchema = z
  .object({
    resourceType: shareResourceTypeSchema,
    fileId: z.string().uuid().optional(),
    folderId: z.string().uuid().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
    password: z.string().min(4, 'Password must be at least 4 characters').max(128).optional(),
    maxAccesses: z.number().int().positive().max(100_000).nullable().optional(),
  })
  .refine(
    (data) =>
      (data.resourceType === 'file' && Boolean(data.fileId) && !data.folderId) ||
      (data.resourceType === 'folder' && Boolean(data.folderId) && !data.fileId),
    'Specify either fileId for file shares or folderId for folder shares',
  );

export const verifySharePasswordSchema = z.object({
  password: z.string().min(1, 'Password is required'),
});

export const publicShareResponseSchema = z.object({
  resourceType: shareResourceTypeSchema,
  permission: sharePermissionSchema,
  requiresPassword: z.boolean(),
  resourceName: z.string(),
  expiresAt: z.string().nullable(),
  file: fileItemSchema.omit({ ownerId: true }).nullable(),
  folder: folderItemSchema.omit({ ownerId: true }).nullable(),
  folders: z.array(folderItemSchema.omit({ ownerId: true })),
  files: z.array(fileItemSchema.omit({ ownerId: true })),
});

export type ShareResourceType = z.infer<typeof shareResourceTypeSchema>;
export type SharePermission = z.infer<typeof sharePermissionSchema>;
export type ShareItem = z.infer<typeof shareItemSchema>;
export type CreateShareInput = z.infer<typeof createShareSchema>;
export type VerifySharePasswordInput = z.infer<typeof verifySharePasswordSchema>;
export type PublicShareResponse = z.infer<typeof publicShareResponseSchema>;
