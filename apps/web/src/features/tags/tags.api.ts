import { type CreateTagInput, type FileItem, type TagItem } from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function listTagsRequest(): Promise<{ tags: TagItem[] }> {
  return apiFetch<{ tags: TagItem[] }>('/tags');
}

export function createTagRequest(input: CreateTagInput): Promise<{ tag: TagItem }> {
  return apiFetch<{ tag: TagItem }>('/tags', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function assignTagRequest(fileId: string, tagId: string): Promise<{ assigned: true }> {
  return apiFetch<{ assigned: true }>('/tags/assign', {
    method: 'POST',
    body: JSON.stringify({ fileId, tagId }),
  });
}

export function listFilesByTagRequest(tagId: string): Promise<{ files: FileItem[] }> {
  return apiFetch<{ files: FileItem[] }>(`/tags/${tagId}/files`);
}
