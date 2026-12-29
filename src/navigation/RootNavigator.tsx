import { AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { apiRequest } from '../lib/api';
import React, { useEffect } from 'react';
import { DeviceEventEmitter } from 'react-native';
import {
  NavigationContainer,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import WelcomeScreen from '../screens/onboarding/WelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import MainTabsScreen from '../screens/train/MainTabsScreen';
import WorkoutScreen from '../screens/train/WorkoutScreen';
import PersonalRecordsScreen from '../screens/train/PersonalRecordsScreen';
import WorkoutDetailsScreen from '../screens/train/WorkoutDetailsScreen';
import WorkoutHistoryScreen from '../screens/train/WorkoutHistoryScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import ChangePasswordScreen from '../screens/settings/ChangePasswordScreen';
import ActiveSessionsScreen from '../screens/settings/ActiveSessionsScreen';
import AboutScreen from '../screens/settings/AboutScreen';
import TermsScreen from '../screens/auth/TermsScreen';
import RivalProfileScreen from '../screens/compete/RivalProfileScreen';
import PRBattlesScreen from '../screens/compete/PRBattlesScreen';

export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  Onboarding: undefined;
  MainTabs: undefined;
  Workout: undefined;
  PersonalRecords: undefined;
  WorkoutDetails: { workout: any };
  WorkoutHistory: undefined;
  Settings: undefined;
  ChangePassword: undefined;
  ActiveSessions: undefined;
  About: undefined;
  Terms: undefined;
  PRBattles: undefined;
  RivalProfile: {
  rival: {
    connectionId: string;
    friend: {
      unique_id: string;
      name: string | null;
      username: string;
      experience_level: string | null;
    };
    competeAccess: {
      currentUser: boolean;
      friend: boolean;
    } | null;
  };
};



};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  useEffect(() => {
  let checking = false;

  const checkSession = async () => {
    if (checking) return;

    checking = true;

    try {
      const token = await SecureStore.getItemAsync('anodos_auth_token');

      if (!token) return;

      await apiRequest('/api/auth/me');
    } catch (error) {
      // Network errors should not log out the user.
      // Revoked sessions are handled by apiRequest
      // and the global ANODOS_SESSION_EXPIRED event.
    } finally {
      checking = false;
    }
  };

  const interval = setInterval(checkSession, 10000);

  const appStateSubscription = AppState.addEventListener(
    'change',
    (nextState) => {
      if (nextState === 'active') {
        checkSession();
      }
    },
  );

  return () => {
    clearInterval(interval);
    appStateSubscription.remove();
  };
}, []);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      'ANODOS_SESSION_EXPIRED',
      () => {
        if (navigationRef.isReady()) {
          navigationRef.resetRoot({
            index: 0,
            routes: [{ name: 'Welcome' }],
          });
        }
      },
    );

    return () => subscription.remove();
  }, [navigationRef]);

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        initialRouteName="Welcome"
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: '#0B0E14' },
        }}
      >
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen
          name="MainTabs"
          component={MainTabsScreen}
          options={{ gestureEnabled: false }}
        />
        <Stack.Screen name="Workout" component={WorkoutScreen} />
        <Stack.Screen name="PersonalRecords" component={PersonalRecordsScreen} />
        <Stack.Screen name="WorkoutDetails" component={WorkoutDetailsScreen} />
        <Stack.Screen name="WorkoutHistory" component={WorkoutHistoryScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
        <Stack.Screen name="ActiveSessions" component={ActiveSessionsScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
        <Stack.Screen name="Terms" component={TermsScreen} />
        <Stack.Screen name="RivalProfile"component={RivalProfileScreen}/>
        <Stack.Screen name="PRBattles"component={PRBattlesScreen}/>
      </Stack.Navigator>
    </NavigationContainer>
  );
}
