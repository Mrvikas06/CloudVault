import { z } from 'zod';

export const notificationItemSchema = z.object({
  id: z.string().uuid(),
  type: z.string(),
  title: z.string(),
  body: z.string(),
  isRead: z.boolean(),
  createdAt: z.string(),
});

export type NotificationItem = z.infer<typeof notificationItemSchema>;
