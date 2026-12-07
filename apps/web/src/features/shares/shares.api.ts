import {
  type CreateShareInput,
  type PublicShareResponse,
  type ShareItem,
} from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function createShareRequest(
  input: CreateShareInput,
): Promise<{ share: ShareItem; shareToken: string }> {
  return apiFetch<{ share: ShareItem; shareToken: string }>('/shares', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function listSharesRequest(): Promise<{ shares: ShareItem[] }> {
  return apiFetch<{ shares: ShareItem[] }>('/shares');
}

export function revokeShareRequest(shareId: string): Promise<{ share: ShareItem }> {
  return apiFetch<{ share: ShareItem }>(`/shares/${shareId}/revoke`, {
    method: 'POST',
  });
}

export function getPublicShareRequest(
  token: string,
  unlockToken?: string | null,
  folderId?: string | null,
): Promise<PublicShareResponse> {
  const query = folderId ? `?folderId=${encodeURIComponent(folderId)}` : '';
  return apiFetch<PublicShareResponse>(`/shares/public/${encodeURIComponent(token)}${query}`, {
    skipAuthRefresh: true,
    headers: unlockToken ? { 'X-Share-Pass': unlockToken } : undefined,
  });
}

export function verifySharePasswordRequest(
  token: string,
  password: string,
): Promise<{ unlockToken: string; share: PublicShareResponse }> {
  return apiFetch<{ unlockToken: string; share: PublicShareResponse }>(
    `/shares/public/${encodeURIComponent(token)}/verify`,
    {
      method: 'POST',
      body: JSON.stringify({ password }),
      skipAuthRefresh: true,
    },
  );
}

export function getPublicDownloadRequest(
  token: string,
  unlockToken?: string | null,
  fileId?: string,
): Promise<{ url: string; fileName: string; mimeType: string; sizeBytes: number }> {
  const query = fileId ? `?fileId=${encodeURIComponent(fileId)}` : '';
  return apiFetch<{ url: string; fileName: string; mimeType: string; sizeBytes: number }>(
    `/shares/public/${encodeURIComponent(token)}/download${query}`,
    {
      skipAuthRefresh: true,
      headers: unlockToken ? { 'X-Share-Pass': unlockToken } : undefined,
    },
  );
}
