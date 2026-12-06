import { z } from 'zod';

export const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string(),
  storageQuotaBytes: z.number().nonnegative(),
  storageUsedBytes: z.number().nonnegative(),
  createdAt: z.string(),
});

export type User = z.infer<typeof userSchema>;
