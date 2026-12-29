import { getStoredToken, invalidateStoredAuth } from '../utils/authStorage';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

export type ApiError = Error & {
  status?: number;
  details?: Record<string, string>;
};

export interface ApiRequestOptions extends RequestInit {
  fallbackErrorMessage?: string;
}

export async function apiRequest<T = unknown>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
  const { fallbackErrorMessage = 'Request failed', headers: optionHeaders, ...fetchOptions } = options;
  const token = getStoredToken();

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...optionHeaders,
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
    });
  } catch {
    const networkError = new Error('Unable to reach the server. Please check your connection and try again.') as ApiError;
    networkError.status = 0;
    throw networkError;
  }

  const data = (await response.json().catch(() => ({}))) as {
    message?: string;
    errors?: Record<string, string>;
  };

  if (!response.ok) {
    if (response.status === 401 || (response.status === 400 && data.message === 'Invalid token')) {
      invalidateStoredAuth();
    }

    const error = new Error(data.message || fallbackErrorMessage) as ApiError;
    error.status = response.status;
    error.details = data.errors;
    throw error;
  }

  return data as T;
}
