import { type ApiError, type AuthResponse } from '@cloudvault/shared';
import { useAuthStore } from '@/stores/auth.store';

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshInFlight: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!response.ok) {
        useAuthStore.getState().clearAuth();
        return null;
      }

      const data = (await response.json()) as AuthResponse;
      useAuthStore.getState().setAuth(data.user, data.accessToken);
      return data.accessToken;
    } catch {
      useAuthStore.getState().clearAuth();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

interface ApiFetchOptions extends RequestInit {
  skipAuthRefresh?: boolean;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { skipAuthRefresh = false, headers: customHeaders, ...rest } = options;

  const buildHeaders = (token: string | null): Headers => {
    const headers = new Headers(customHeaders);
    if (!headers.has('Content-Type') && rest.body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  };

  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: buildHeaders(useAuthStore.getState().accessToken),
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuthRefresh) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...rest,
        headers: buildHeaders(newToken),
        credentials: 'include',
      });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const apiErr = payload as ApiError | null;
    throw new ApiRequestError(
      response.status,
      apiErr?.error?.code ?? 'REQUEST_FAILED',
      apiErr?.error?.message ?? 'Request failed',
      apiErr?.error?.details,
    );
  }

  return payload as T;
}
