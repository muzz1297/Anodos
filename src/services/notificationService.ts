import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

import { apiRequest } from '../lib/api';

export type NotificationState = 'ON' | 'OFF' | 'UNAVAILABLE';

// Also show notifications while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Connects this phone to the logged-in account. Only shows the permission
 * question when `ask` is true, so ask at a moment when the reason is clear.
 */
export async function registerForNotifications(
  ask: boolean
): Promise<NotificationState> {
  try {
    // Simulators can't receive notifications.
    if (!Device.isDevice) return 'UNAVAILABLE';

    if (Platform.OS === 'android') {
      // Android 13 only asks for permission once a channel exists. Users can
      // turn each of these off in the phone's settings.
      for (const [id, name] of [
        ['friends', 'Friend requests'],
        ['challenges', 'Challenges'],
      ]) {
        await Notifications.setNotificationChannelAsync(id, {
          name,
          importance: Notifications.AndroidImportance.HIGH,
          lightColor: '#FF6B35',
        });
      }
    }

    let { granted } = await Notifications.getPermissionsAsync();

    if (!granted && ask) {
      ({ granted } = await Notifications.requestPermissionsAsync());
    }

    if (!granted) return 'OFF';

    const { data } = await Notifications.getExpoPushTokenAsync({
      projectId: Constants.expoConfig?.extra?.eas?.projectId,
    });

    await apiRequest('/api/notifications/register-token', 'POST', {
      expo_push_token: data,
      platform: Platform.OS,
    });

    return 'ON';
  } catch (error) {
    console.warn('Notifications are not available:', error);
    return 'UNAVAILABLE';
  }
}
