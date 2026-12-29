import { Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { apiRequest, AUTH_TOKEN_KEY } from '../lib/api';
import { useWorkoutStore } from '../store/workoutStore';
import { registerForNotifications } from './notificationService';
import { connectPurchases } from './purchases';
import { syncPendingWorkouts } from './workoutSync';

export async function startSession(token: string, userId: string) {
  await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
  useWorkoutStore.getState().switchAccount(userId);
  // Without asking: that happens when there is something to be notified about.
  registerForNotifications(false);
  connectPurchases(userId).catch(() => undefined);
}

/** Forgets the account on this device. */
export async function clearSession() {
  await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  useWorkoutStore.getState().resetForAccount();
}

export async function logOut() {
  // Best effort: being offline must not stop anyone from logging out.
  await apiRequest('/api/auth/logout', 'POST', undefined, 4000).catch(
    () => undefined
  );
  await clearSession();
}

/**
 * Logging out deletes the data on this device. Uploads what it can first, and
 * asks before anything would be lost. Resolves to false if the user cancels.
 */
export async function confirmNothingIsLost(): Promise<boolean> {
  await syncPendingWorkouts();

  const { completedWorkouts, isActive, exercises } =
    useWorkoutStore.getState();
  const losses = [
    completedWorkouts.length > 0 &&
      `${completedWorkouts.length} finished workout(s) not uploaded yet`,
    isActive && exercises.length > 0 && 'the workout in progress',
  ].filter(Boolean);

  if (losses.length === 0) return true;

  return new Promise((resolve) => {
    Alert.alert(
      'You will lose workouts',
      `Logging out now deletes ${losses.join(' and ')}.`,
      [
        { text: 'STAY LOGGED IN', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'LOG OUT ANYWAY',
          style: 'destructive',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}
