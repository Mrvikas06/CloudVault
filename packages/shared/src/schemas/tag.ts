import { z } from 'zod';

export const colorLabelSchema = z.enum([
  'none',
  'slate',
  'red',
  'amber',
  'emerald',
  'blue',
  'violet',
]);

export const tagSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  color: z.string(),
  createdAt: z.string(),
});

export const createTagSchema = z.object({
  name: z.string().trim().min(1, 'Tag name is required').max(40),
  color: colorLabelSchema.exclude(['none']).default('blue'),
});

export const assignTagSchema = z.object({
  fileId: z.string().uuid(),
  tagId: z.string().uuid(),
});

export type ColorLabel = z.infer<typeof colorLabelSchema>;
export type TagItem = z.infer<typeof tagSchema>;
export type CreateTagInput = z.infer<typeof createTagSchema>;
