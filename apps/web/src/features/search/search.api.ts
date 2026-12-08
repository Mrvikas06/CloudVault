import { type SearchFileType, type SearchResponse } from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export interface SearchRequestParams {
  q?: string;
  type?: SearchFileType;
  from?: string;
  to?: string;
  limit?: number;
}

export function searchItemsRequest(params: SearchRequestParams): Promise<SearchResponse> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.type && params.type !== 'all') qs.set('type', params.type);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.limit) qs.set('limit', String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch<SearchResponse>(`/search${suffix}`);
}
