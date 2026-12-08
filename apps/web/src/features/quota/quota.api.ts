import { type StorageUsage } from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function getStorageUsageRequest(): Promise<StorageUsage> {
  return apiFetch<StorageUsage>('/quota');
}
