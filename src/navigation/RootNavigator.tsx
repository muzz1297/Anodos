import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import React, { useEffect, useState } from 'react';
import { AppState, DeviceEventEmitter, View } from 'react-native';
import {
  NavigationContainer,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { AnodosLogo } from '../components/AnodosLogo';
import {
  apiRequest,
  AUTH_TOKEN_KEY,
  SESSION_EXPIRED_EVENT,
} from '../lib/api';
import type { CompeteAccess } from '../lib/compete';
import { registerForNotifications } from '../services/notificationService';
import { connectPurchases } from '../services/purchases';
import { useWorkoutStore } from '../store/workoutStore';
import WelcomeScreen from '../screens/onboarding/WelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import MainTabsScreen from '../screens/train/MainTabsScreen';
import WorkoutScreen from '../screens/train/WorkoutScreen';
import RepCounterScreen from '../screens/train/RepCounterScreen';
import FilmSetScreen from '../screens/train/FilmSetScreen';
import LiftVideoScreen from '../screens/train/LiftVideoScreen';
import PersonalRecordsScreen from '../screens/train/PersonalRecordsScreen';
import WorkoutDetailsScreen from '../screens/train/WorkoutDetailsScreen';
import WorkoutHistoryScreen from '../screens/train/WorkoutHistoryScreen';
import SettingsScreen from '../screens/settings/SettingsScreen';
import ChangePasswordScreen from '../screens/settings/ChangePasswordScreen';
import ActiveSessionsScreen from '../screens/settings/ActiveSessionsScreen';
import DeleteAccountScreen from '../screens/settings/DeleteAccountScreen';
import RestDaysScreen from '../screens/settings/RestDaysScreen';
import BlockedScreen from '../screens/settings/BlockedScreen';
import PersonScreen from '../screens/friends/PersonScreen';
import ReportScreen from '../screens/friends/ReportScreen';
import HelpScreen from '../screens/settings/HelpScreen';
import AboutScreen from '../screens/settings/AboutScreen';
import TermsScreen from '../screens/auth/TermsScreen';
import RivalProfileScreen from '../screens/compete/RivalProfileScreen';
import PRBattlesScreen from '../screens/compete/PRBattlesScreen';
import ConsistencyBattleScreen from '../screens/compete/ConsistencyBattleScreen';
import LeaderboardScreen from '../screens/compete/LeaderboardScreen';
import ActivityScreen from '../screens/compete/ActivityScreen';
import ChallengesScreen from '../screens/compete/ChallengesScreen';
import NewChallengeScreen from '../screens/compete/NewChallengeScreen';
import SubscriptionScreen from '../screens/compete/SubscriptionScreen';

export type Rival = {
  connectionId: string;
  friend: {
    unique_id: string;
    name: string | null;
    username: string;
    experience_level: string | null;
  };
  competeAccess: CompeteAccess | null;
};

export type Person = {
  unique_id: string;
  username: string;
  name: string | null;
};

export type RootStackParamList = {
  Welcome: undefined;
  Login: { email: string; notice: string } | undefined;
  ForgotPassword: { email: string };
  Register: undefined;
  Onboarding: undefined;
  /** A new object each time, so opening it again also refreshes. */
  MainTabs: { tab: 'FRIENDS' } | undefined;
  Workout: undefined;
  RepCounter: { exerciseId: string; setId: string };
  FilmSet: { exerciseId: string; setId: string };
  LiftVideo: { videoId: string };
  PersonalRecords: undefined;
  WorkoutDetails: { workout: any };
  WorkoutHistory: undefined;
  Settings: undefined;
  ChangePassword: undefined;
  ActiveSessions: undefined;
  DeleteAccount: undefined;
  RestDays: undefined;
  Help: undefined;
  Blocked: undefined;
  Person: { person: Person; isFriend: boolean };
  Report: { person: Person };
  About: undefined;
  Terms: undefined;
  PRBattles: { rival: Rival } | undefined;
  ConsistencyBattle: { rival: Rival } | undefined;
  Leaderboard: undefined;
  Subscription: undefined;
  Activity: undefined;
  Challenges: { fromNotification: string } | undefined;
  NewChallenge: { rival: Rival } | undefined;
  RivalProfile: { rival: Rival };
};

const workoutStoreReady = () =>
  new Promise<void>((resolve) => {
    if (useWorkoutStore.persist.hasHydrated()) resolve();
    else useWorkoutStore.persist.onFinishHydration(() => resolve());
  });

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [initialRoute, setInitialRoute] = useState<
    'Welcome' | 'MainTabs' | null
  >(null);

  // Stay logged in between launches. A session that is over is caught by the
  // first request, which sends the user back to Welcome.
  useEffect(() => {
    Promise.all([SecureStore.getItemAsync(AUTH_TOKEN_KEY), workoutStoreReady()])
      .then(([token]) => {
        setInitialRoute(token ? 'MainTabs' : 'Welcome');
        if (!token) return;

        registerForNotifications(false);
        const { accountId } = useWorkoutStore.getState();
        // The subscription screen tries again if this fails.
        if (accountId) connectPurchases(accountId).catch(() => undefined);
      })
      .catch(() => setInitialRoute('Welcome'));
  }, []);

  useEffect(() => {
  let checking = false;

  const checkSession = async () => {
    if (checking) return;

    checking = true;

    try {
      const token = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);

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

  const interval = setInterval(() => {
    if (AppState.currentState === 'active') checkSession();
  }, 60000);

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
      SESSION_EXPIRED_EVENT,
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

  // A tap on a notification, also when it started the app.
  const [ready, setReady] = useState(false);
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!ready || !response) return;

    const { identifier, content } = response.notification.request;
    Notifications.clearLastNotificationResponse();

    SecureStore.getItemAsync(AUTH_TOKEN_KEY).then((token) => {
      if (!token) return;

      if (content.data?.screen === 'CHALLENGES') {
        navigationRef.navigate('Challenges', { fromNotification: identifier });
      } else if (content.data?.screen === 'FRIENDS') {
        navigationRef.navigate('MainTabs', { tab: 'FRIENDS' });
      }
    });
  }, [ready, response, navigationRef]);

  if (!initialRoute) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0B0E14',
        }}
      >
        <AnodosLogo size={76} />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} onReady={() => setReady(true)}>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: '#0B0E14' },
        }}
      >
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen
          name="MainTabs"
          component={MainTabsScreen}
          options={{ gestureEnabled: false }}
        />
        <Stack.Screen name="Workout" component={WorkoutScreen} />
        <Stack.Screen name="RepCounter" component={RepCounterScreen} />
        <Stack.Screen
          name="FilmSet"
          component={FilmSetScreen}
          // Swiping back can't be stopped, and would lose the video.
          options={{ gestureEnabled: false }}
        />
        <Stack.Screen name="LiftVideo" component={LiftVideoScreen} />
        <Stack.Screen name="PersonalRecords" component={PersonalRecordsScreen} />
        <Stack.Screen name="WorkoutDetails" component={WorkoutDetailsScreen} />
        <Stack.Screen name="WorkoutHistory" component={WorkoutHistoryScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
        <Stack.Screen name="ActiveSessions" component={ActiveSessionsScreen} />
        <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
        <Stack.Screen name="RestDays" component={RestDaysScreen} />
        <Stack.Screen name="Help" component={HelpScreen} />
        <Stack.Screen name="Blocked" component={BlockedScreen} />
        <Stack.Screen name="Person" component={PersonScreen} />
        <Stack.Screen name="Report" component={ReportScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
        <Stack.Screen name="Terms" component={TermsScreen} />
        <Stack.Screen name="RivalProfile" component={RivalProfileScreen} />
        <Stack.Screen name="PRBattles" component={PRBattlesScreen} />
        <Stack.Screen
          name="ConsistencyBattle"
          component={ConsistencyBattleScreen}
        />
        <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
        <Stack.Screen name="Subscription" component={SubscriptionScreen} />
        <Stack.Screen name="Activity" component={ActivityScreen} />
        <Stack.Screen name="Challenges" component={ChallengesScreen} />
        <Stack.Screen name="NewChallenge" component={NewChallengeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
