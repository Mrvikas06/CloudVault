import { z } from 'zod';

export const workspaceRoleSchema = z.enum(['owner', 'editor', 'viewer']);
export const collaboratorRoleSchema = z.enum(['editor', 'viewer']);

export const workspaceSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  ownerId: z.string().uuid(),
  role: workspaceRoleSchema.optional(),
  createdAt: z.string(),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(120),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: collaboratorRoleSchema.default('viewer'),
});

export const shareWithUserSchema = z.object({
  recipientEmail: z.string().trim().toLowerCase().email(),
  resourceType: z.enum(['file', 'folder']),
  resourceId: z.string().uuid(),
  role: collaboratorRoleSchema.default('viewer'),
});

export const createCommentSchema = z.object({
  body: z.string().trim().min(1, 'Comment cannot be empty').max(2000),
});

export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;
export type CollaboratorRole = z.infer<typeof collaboratorRoleSchema>;
export type WorkspaceItem = z.infer<typeof workspaceSchema>;
