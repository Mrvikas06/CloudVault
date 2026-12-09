import { apiFetch } from '@/lib/api-client';

export function requestPasswordReset(email: string): Promise<{ sent: true }> {
  return apiFetch<{ sent: true }>('/security/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function confirmPasswordReset(token: string, newPassword: string): Promise<{ reset: true }> {
  return apiFetch<{ reset: true }>('/security/password-reset/confirm', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });
}

export function requestEmailVerification(): Promise<{ sent: true }> {
  return apiFetch<{ sent: true }>('/security/verify-email/request', {
    method: 'POST',
  });
}

export function confirmEmailVerification(token: string): Promise<{ verified: true }> {
  return apiFetch<{ verified: true }>('/security/verify-email/confirm', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export interface SessionInfo {
  id: string;
  familyId: string;
  createdAt: string;
  expiresAt: string;
}

export function getTotpStatusRequest(): Promise<{
  enabled: boolean;
  remainingRecoveryCodes: number;
}> {
  return apiFetch('/security/totp/status');
}

export function setupTotpRequest(): Promise<{ secret: string; otpauthUri: string }> {
  return apiFetch('/security/totp/setup', { method: 'POST' });
}

export function enableTotpRequest(
  code: string,
): Promise<{ enabled: true; recoveryCodes: string[] }> {
  return apiFetch('/security/totp/enable', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function disableTotpRequest(code: string): Promise<{ enabled: false }> {
  return apiFetch('/security/totp/disable', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function listSessionsRequest(): Promise<{ sessions: SessionInfo[] }> {
  return apiFetch('/security/sessions');
}

export function revokeSessionRequest(id: string): Promise<{ revoked: true }> {
  return apiFetch(`/security/sessions/${id}`, { method: 'DELETE' });
}
