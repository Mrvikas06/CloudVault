import { type ActivityFeedResponse } from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function getActivityFeedRequest(limit?: number): Promise<ActivityFeedResponse> {
  const query = limit !== undefined ? `?limit=${limit}` : '';
  return apiFetch<ActivityFeedResponse>(`/activity${query}`);
}
