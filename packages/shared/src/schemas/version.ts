import { z } from 'zod';

export const fileVersionSchema = z.object({
  id: z.string().uuid(),
  fileId: z.string().uuid(),
  versionNumber: z.number().int().positive(),
  mimeType: z.string(),
  sizeBytes: z.number().nonnegative(),
  contentHash: z.string().nullable(),
  createdAt: z.string(),
});

export const versionHistoryResponseSchema = z.object({
  versions: z.array(fileVersionSchema),
});

export type FileVersion = z.infer<typeof fileVersionSchema>;
export type VersionHistoryResponse = z.infer<typeof versionHistoryResponseSchema>;
