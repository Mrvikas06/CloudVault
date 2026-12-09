import { type CollaboratorRole } from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export interface SharedWithMeItem {
  id: string;
  ownerId: string;
  recipientUserId: string;
  resourceType: 'file' | 'folder';
  fileId: string | null;
  folderId: string | null;
  role: 'owner' | 'editor' | 'viewer';
  resourceName?: string;
  ownerEmail?: string;
  createdAt: string;
}

export interface FileCommentItem {
  id: string;
  fileId: string;
  authorId: string;
  authorName?: string;
  body: string;
  createdAt: string;
}

export function listSharedWithMeRequest(): Promise<{ items: SharedWithMeItem[] }> {
  return apiFetch('/collaboration/shared-with-me');
}

export function shareWithUserRequest(input: {
  recipientEmail: string;
  resourceType: 'file' | 'folder';
  resourceId: string;
  role: CollaboratorRole;
}): Promise<{ share: SharedWithMeItem }> {
  return apiFetch('/collaboration/share', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateShareRoleRequest(
  shareId: string,
  role: CollaboratorRole,
): Promise<{ updated: true }> {
  return apiFetch(`/collaboration/share/${shareId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export function listFileCommentsRequest(fileId: string): Promise<{ comments: FileCommentItem[] }> {
  return apiFetch(`/collaboration/files/${fileId}/comments`);
}

export function addFileCommentRequest(
  fileId: string,
  body: string,
): Promise<{ comment: FileCommentItem }> {
  return apiFetch(`/collaboration/files/${fileId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
}
