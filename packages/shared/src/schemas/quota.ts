import { z } from 'zod';

export const storageUsageSchema = z.object({
  usedBytes: z.number().nonnegative(),
  quotaBytes: z.number().positive(),
  remainingBytes: z.number().nonnegative(),
  percentage: z.number().min(0).max(100),
  activeBytes: z.number().nonnegative(),
  trashedBytes: z.number().nonnegative(),
  fileCount: z.number().int().nonnegative(),
});

export type StorageUsage = z.infer<typeof storageUsageSchema>;
