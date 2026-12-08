import {
  type TrashActionInput,
  type TrashListResponse,
  type TrashResourceType,
} from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function listTrashRequest(): Promise<TrashListResponse> {
  return apiFetch<TrashListResponse>('/trash');
}

export function softDeleteRequest(input: TrashActionInput): Promise<{ deleted: true }> {
  return apiFetch<{ deleted: true }>('/trash/delete', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function restoreTrashRequest(input: TrashActionInput): Promise<{ restored: true }> {
  return apiFetch<{ restored: true }>('/trash/restore', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function permanentDeleteRequest(
  resourceType: TrashResourceType,
  id: string,
): Promise<{ deleted: true }> {
  return apiFetch<{ deleted: true }>(`/trash/${resourceType}/${id}`, {
    method: 'DELETE',
  });
}

export function emptyTrashRequest(): Promise<{ deletedCount: number }> {
  return apiFetch<{ deletedCount: number }>('/trash', {
    method: 'DELETE',
  });
}
