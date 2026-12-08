import { apiFetch } from '@/lib/api-client';

export interface QueueStatsItem {
  name: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface QueueDashboardResponse {
  queues: QueueStatsItem[];
  deadLetterCount: number;
  unavailable?: boolean;
}

export function getQueueDashboardRequest(): Promise<QueueDashboardResponse> {
  return apiFetch<QueueDashboardResponse>('/jobs');
}
