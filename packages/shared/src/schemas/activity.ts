import { z } from 'zod';

export const activityActionSchema = z.enum([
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

export const activityItemSchema = z.object({
  id: z.string().uuid(),
  action: activityActionSchema,
  resourceType: z.string(),
  resourceId: z.string().uuid(),
  resourceName: z.string(),
  metadata: z.record(z.unknown()).nullable(),
  createdAt: z.string(),
});

export const activityFeedResponseSchema = z.object({
  activities: z.array(activityItemSchema),
});

export type ActivityAction = z.infer<typeof activityActionSchema>;
export type ActivityItem = z.infer<typeof activityItemSchema>;
export type ActivityFeedResponse = z.infer<typeof activityFeedResponseSchema>;
