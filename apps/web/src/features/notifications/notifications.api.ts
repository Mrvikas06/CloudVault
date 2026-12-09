import { type NotificationItem } from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function listNotificationsRequest(): Promise<{ notifications: NotificationItem[] }> {
  return apiFetch('/notifications');
}

export function markAllNotificationsReadRequest(): Promise<{ read: true }> {
  return apiFetch('/notifications/read-all', { method: 'POST' });
}

export function markNotificationReadRequest(id: string): Promise<{ read: true }> {
  return apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
}
