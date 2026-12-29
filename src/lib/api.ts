import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { DeviceEventEmitter } from 'react-native';

export const AUTH_TOKEN_KEY = 'anodos_auth_token';
export const SESSION_EXPIRED_EVENT = 'ANODOS_SESSION_EXPIRED';

function resolveBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (configured) return configured.replace(/\/+$/, '');

  // In development the backend runs on the same computer as Expo.
  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];

  return devHost ? `http://${devHost}:8080` : '';
}

export const API_BASE_URL = resolveBaseUrl();

/** The server answered with an error. Network failures are plain Errors. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest(
  endpoint: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET',
  body?: Record<string, unknown>,
  timeoutMs = 15000,
) {
  if (!API_BASE_URL) {
    throw new Error('EXPO_PUBLIC_API_URL is not set for this build.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const token = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const responseText = await response.text();
    let data: any = {};

    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      throw new ApiError(
        `The server sent an unexpected response (${response.status}).`,
        response.status
      );
    }

    if (!response.ok) {
      const errorCode = data?.code || data?.error?.code;

      if (
        response.status === 401 &&
        [
          'DEVICE_SESSION_REVOKED',
          'SESSION_REVOKED',
          'SESSION_INVALID',
        ].includes(errorCode) &&
        // A late answer for an old token must not end a newer session.
        (await SecureStore.getItemAsync(AUTH_TOKEN_KEY)) === token
      ) {
        await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
        DeviceEventEmitter.emit(SESSION_EXPIRED_EVENT);
      }

      const errorMessage =
        typeof data?.error === 'string'
          ? data.error
          : data?.error?.message ||
            data?.message ||
            'API request failed.';

      throw new ApiError(errorMessage, response.status, errorCode);
    }

    return data;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'The server is taking too long to respond. Check your connection and try again.',
      );
    }

    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
