import crypto from 'node:crypto';
import path from 'node:path';

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).trim();
  const normalized = base
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^_+/, '')
    .slice(0, 120);

  return normalized || 'file';
}

export function buildSafeStorageKey(userId: string, fileName: string, now = new Date()): string {
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const safeName = sanitizeFileName(fileName);
  const uniqueId = crypto.randomUUID();

  return `users/${userId}/${year}/${month}/${uniqueId}-${safeName}`;
}
