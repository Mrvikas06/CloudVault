import { type FileItem, type VersionHistoryResponse } from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function listVersionsRequest(fileId: string): Promise<VersionHistoryResponse> {
  return apiFetch<VersionHistoryResponse>(`/versions/${fileId}`);
}

export function restoreVersionRequest(
  fileId: string,
  versionId: string,
): Promise<{ file: FileItem }> {
  return apiFetch<{ file: FileItem }>(`/versions/${fileId}/restore/${versionId}`, {
    method: 'POST',
  });
}
