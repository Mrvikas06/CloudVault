import {
  type CreateFolderInput,
  type FileItem,
  type FolderContentsResponse,
  type FolderItem,
  type MoveItemsInput,
} from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function getFolderContentsRequest(folderId: string | null): Promise<FolderContentsResponse> {
  const path = folderId ? `/folders/${folderId}/contents` : '/folders/contents';
  return apiFetch<FolderContentsResponse>(path);
}

export function getFolderTreeRequest(): Promise<{ folders: FolderItem[] }> {
  return apiFetch<{ folders: FolderItem[] }>('/folders/tree');
}

export function createFolderRequest(input: CreateFolderInput): Promise<{ folder: FolderItem }> {
  return apiFetch<{ folder: FolderItem }>('/folders', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function renameFolderRequest(
  folderId: string,
  name: string,
): Promise<{ folder: FolderItem }> {
  return apiFetch<{ folder: FolderItem }>(`/folders/${folderId}/rename`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}

export function renameFileRequest(fileId: string, name: string): Promise<{ file: FileItem }> {
  return apiFetch<{ file: FileItem }>(`/files/${fileId}/rename`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}

export function moveItemsRequest(input: MoveItemsInput): Promise<{ movedCount: number }> {
  return apiFetch<{ movedCount: number }>('/folders/move', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
