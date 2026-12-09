import { type StorageUsage } from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function getStorageUsageRequest(): Promise<StorageUsage> {
  return apiFetch<StorageUsage>('/quota');
}

export interface StorageAnalytics {
  byType: Array<{ category: string; bytes: number; count: number }>;
  largestFiles: Array<{ id: string; name: string; mimeType: string; sizeBytes: number }>;
  growthByMonth: Array<{ month: string; bytes: number }>;
}

export function getStorageAnalyticsRequest(): Promise<StorageAnalytics> {
  return apiFetch<StorageAnalytics>('/quota/analytics');
}
