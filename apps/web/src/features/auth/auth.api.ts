import {
  type AuthResponse,
  type LoginInput,
  type RegisterInput,
  type User,
} from '@cloudvault/shared';
import { apiFetch } from '@/lib/api-client';

export function loginRequest(input: LoginInput): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
    skipAuthRefresh: true,
  });
}

export function registerRequest(input: RegisterInput): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
    skipAuthRefresh: true,
  });
}

export function logoutRequest(): Promise<void> {
  return apiFetch<void>('/auth/logout', {
    method: 'POST',
    skipAuthRefresh: true,
  });
}

export function getCurrentUserRequest(): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/auth/me');
}
