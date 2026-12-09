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
