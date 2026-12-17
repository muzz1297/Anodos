
import * as SecureStore from 'expo-secure-store';
import { DeviceEventEmitter } from 'react-native';

export const API_BASE_URL = 'http://192.168.0.127:8080';

export async function apiRequest(
  endpoint: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET',
  body?: Record<string, unknown>,
) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 15000);

  try {
    const token = await SecureStore.getItemAsync('anodos_auth_token');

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
      throw new Error(
        `Server returned a non-JSON response (${response.status}): ${responseText.slice(0, 200)}`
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
        ].includes(errorCode)
      ) {
        await SecureStore.deleteItemAsync('anodos_auth_token');
        DeviceEventEmitter.emit('ANODOS_SESSION_EXPIRED');

        return {};
      }

      const errorMessage =
        typeof data?.error === 'string'
          ? data.error
          : data?.error?.message ||
            data?.message ||
            'API request failed.';

      throw new Error(errorMessage);
    }

    return data;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'Server did not respond within 15 seconds. Check that the ANODOS backend is running.',
      );
    }

    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
