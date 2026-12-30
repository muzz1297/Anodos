
import { useWorkoutStore } from '../../store/workoutStore';

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/RootNavigator';

import EditProfileModal, {
  UserProfile,
} from '../profile/EditProfileModal';

import { apiRequest } from '../../lib/api';
import { openPrivacyPolicy } from '../../lib/links';
import { registerForNotifications } from '../../services/notificationService';
import {
  clearSession,
  confirmNothingIsLost,
  logOut,
} from '../../services/session';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export default function SettingsScreen({ navigation }: Props) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [editVisible, setEditVisible] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const setWorkoutUnit = useWorkoutStore(
  (state) => state.setUnitPreference
);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const response = await apiRequest('/api/auth/me');
        const loadedProfile = response?.user ?? null;

setProfile(loadedProfile);

if (
  loadedProfile?.unit_preference === 'kg' ||
  loadedProfile?.unit_preference === 'lb'
) {
  setWorkoutUnit(loadedProfile.unit_preference);
}
     } catch (error) {
  console.warn('SETTINGS PROFILE ERROR:', error);
}
    };

    loadProfile();
  }, []);

  const resetToWelcome = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'Welcome' }],
    });
  };

  const handleLogout = () => {
    Alert.alert(
      'LOG OUT',
      'Are you sure you want to log out of ANODOS?',
      [
        { text: 'CANCEL', style: 'cancel' },
        {
          text: 'LOG OUT',
          style: 'destructive',
          onPress: async () => {
            try {
              if (!(await confirmNothingIsLost())) return;

              await logOut();
              resetToWelcome();
            } catch {
              Alert.alert('Error', 'Unable to log out. Please try again.');
            }
          },
        },
      ],
    );
  };

  const handleLogoutAll = () => {
    if (loggingOutAll) return;

    Alert.alert(
      'LOG OUT FROM ALL DEVICES',
      'This will log you out of ANODOS on every device, including this one. You will need to log in again.',
      [
        { text: 'CANCEL', style: 'cancel' },
        {
          text: 'LOG OUT EVERYWHERE',
          style: 'destructive',
          onPress: async () => {
            if (loggingOutAll) return;

            setLoggingOutAll(true);

            try {
              if (!(await confirmNothingIsLost())) return;

              await apiRequest('/api/auth/logout-all', 'POST');
              await clearSession();
              resetToWelcome();
            } catch (error) {
              console.error('LOGOUT ALL ERROR:', error);

              Alert.alert(
                'Unable to log out',
                'We could not log out your other devices. Please check your connection and try again.',
              );
            } finally {
              setLoggingOutAll(false);
            }
          },
        },
      ],
    );
  };

 const handleWeightUnitChange = () => {
  const currentUnit = profile?.unit_preference === 'lb' ? 'lb' : 'kg';

  Alert.alert(
    'WEIGHT UNITS',
    'Choose your preferred weight measurement.',
    [
      {
        text: `Kilograms (kg)${currentUnit === 'kg' ? ' ✓' : ''}`,
        onPress: () => saveWeightUnit('kg'),
      },
      {
        text: `Pounds (lb)${currentUnit === 'lb' ? ' ✓' : ''}`,
        onPress: () => saveWeightUnit('lb'),
      },
      {
        text: 'CANCEL',
        style: 'cancel',
      },
    ],
  );
};

const saveWeightUnit = async (unit: 'kg' | 'lb') => {
  if (!profile) return;

  if (profile.unit_preference === unit) return;

  try {
    await apiRequest('/api/auth/profile', 'PATCH', {
      unit_preference: unit,
    });

   setProfile({
  ...profile,
  unit_preference: unit,
});

setWorkoutUnit(unit);
    Alert.alert(
      'PREFERENCE UPDATED',
      `Your preferred weight unit is now ${unit.toUpperCase()}.`,
    );
  } catch (error) {
    console.error('WEIGHT UNIT UPDATE ERROR:', error);

    Alert.alert(
      'UPDATE FAILED',
      'Unable to update your weight preference. Please try again.',
    );
  }
};

  const SettingRow = ({
    icon,
    title,
    subtitle,
    onPress,
    danger = false,
  }: {
    icon: string;
    title: string;
    subtitle: string;
    onPress: () => void;
    danger?: boolean;
  }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.rowIcon}>
        <Text style={styles.iconText}>{icon}</Text>
      </View>

      <View style={styles.rowContent}>
        <Text style={[styles.rowTitle, danger && styles.dangerText]}>
          {title}
        </Text>
        <Text style={styles.rowSubtitle}>{subtitle}</Text>
      </View>

      <Text style={styles.arrow}>›</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backText}>‹</Text>
          </TouchableOpacity>

          <View>
            <Text style={styles.eyebrow}>ANODOS / CONTROL CENTRE</Text>
            <Text style={styles.heading}>SETTINGS</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ACCOUNT</Text>

          <View style={styles.card}>
            <SettingRow
              icon="👤"
              title="Edit Profile"
              subtitle="Manage your personal information"
              onPress={() => {
                if (!profile) {
                  Alert.alert(
                    'Please wait',
                    'Your profile is still loading.',
                  );
                  return;
                }

                setEditVisible(true);
              }}
            />

            <View style={styles.separator} />

            <SettingRow
              icon="⚔"
              title="Compete Subscription"
              subtitle="See plans, manage or cancel"
              onPress={() => navigation.navigate('Subscription')}
            />

            <View style={styles.separator} />

            <SettingRow
  icon="🔒"
  title="Privacy & Security"
  subtitle="Manage your account security"
  onPress={() => navigation.navigate('ActiveSessions')}
/>

            <View style={styles.separator} />

            <SettingRow
              icon="🚫"
              title="Blocked People"
              subtitle="See or unblock them"
              onPress={() => navigation.navigate('Blocked')}
            />

            <View style={styles.separator} />

            <SettingRow
              icon="🌐"
              title={
                loggingOutAll
                  ? 'Logging Out...'
                  : 'Logout from All Devices'
              }
              subtitle="End all active sessions on every device"
              danger
              onPress={handleLogoutAll}
            />

            <View style={styles.separator} />

            <SettingRow
              icon="🗑"
              title="Delete Account"
              subtitle="Delete your account and all its data"
              danger
              onPress={() => navigation.navigate('DeleteAccount')}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PREFERENCES</Text>

          <View style={styles.card}>
            <SettingRow
              icon="🔔"
              title="Notifications"
              subtitle="Friend requests and challenges"
              onPress={handleNotifications}
            />

            <View style={styles.separator} />

            <SettingRow
              icon="👀"
              title="Activity Sharing"
              subtitle="Choose if friends see your workouts"
              onPress={() => navigation.navigate('Activity')}
            />

            <View style={styles.separator} />

            <SettingRow
              icon="🛌"
              title="Rest Days"
              subtitle="Days off that don't break your streak"
              onPress={() => navigation.navigate('RestDays')}
            />

            <View style={styles.separator} />

            <SettingRow
  icon="⚖️"
  title="Weight Units"
  subtitle={`Currently using ${profile?.unit_preference === 'lb' ? 'lb (Pounds)' : 'kg (Kilograms)'}`}
  onPress={handleWeightUnitChange}
/>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>SUPPORT</Text>

          <View style={styles.card}>
            <SettingRow
              icon="❓"
              title="Help & Support"
              subtitle="Answers, and how to reach us"
              onPress={() => navigation.navigate('Help')}
            />

            <View style={styles.separator} />

            <SettingRow
              icon="📄"
              title="Privacy Policy"
              subtitle="What we know about you, and who sees it"
              onPress={openPrivacyPolicy}
            />

            <View style={styles.separator} />

        <SettingRow
  icon="ℹ️"
  title="About ANODOS"
  subtitle="Your training. Your record."
  onPress={() => navigation.navigate('About')}
/>
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutText}>LOG OUT</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>

        <Text style={styles.version}>ANODOS • VERSION 1.0</Text>
      </ScrollView>

      <EditProfileModal
        visible={editVisible}
        profile={profile}
        onClose={() => setEditVisible(false)}
        onSaved={(updatedProfile) => setProfile(updatedProfile)}
      />
    </SafeAreaView>
  );
}
const handleNotifications = async () => {
  const state = await registerForNotifications(true);

  if (state === 'UNAVAILABLE') {
    Alert.alert(
      'Notifications',
      "Notifications can't be turned on right now. Please try again later."
    );
    return;
  }

  Alert.alert(
    state === 'ON' ? 'Notifications are on' : 'Notifications are off',
    state === 'ON'
      ? "You'll hear about friend requests and challenges. Choose which ones in your phone's settings."
      : "Turn them on in your phone's settings to hear about friend requests and challenges.",
    [
      { text: 'OK', style: 'cancel' },
      { text: 'Phone settings', onPress: () => Linking.openSettings() },
    ]
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  content: {
    padding: 24,
    paddingBottom: 50,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 25,
    marginBottom: 40,
    gap: 18,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#171B25',
    borderWidth: 1,
    borderColor: '#303744',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 34,
    lineHeight: 38,
  },
  eyebrow: {
    color: '#8B95A5',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    marginTop: 5,
  },
  section: {
    marginBottom: 30,
  },
  sectionTitle: {
    color: '#FF7043',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 14,
  },
  card: {
    backgroundColor: '#151923',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#2B303B',
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 19,
  },
  rowIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: '#222938',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 20,
  },
  rowContent: {
    flex: 1,
    marginLeft: 14,
  },
  rowTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  rowSubtitle: {
    color: '#8993A3',
    fontSize: 11,
    marginTop: 5,
  },
  arrow: {
    color: '#FF7043',
    fontSize: 28,
    marginLeft: 8,
  },
  separator: {
    height: 1,
    backgroundColor: '#292F3A',
  },
  dangerText: {
    color: '#FF5B5B',
  },
  logoutButton: {
    backgroundColor: '#291A1A',
    borderWidth: 1,
    borderColor: '#A63D36',
    borderRadius: 16,
    padding: 19,
    alignItems: 'center',
    marginTop: 5,
  },
  logoutText: {
    color: '#FF665C',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 2,
  },
  footer: {
    color: '#8993A3',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    textAlign: 'center',
    marginTop: 40,
  },
  version: {
    color: '#596273',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 14,
  },
});
