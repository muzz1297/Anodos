
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { RootStackParamList } from '../../navigation/RootNavigator';
import { apiRequest } from '../../lib/api';
import {
  clearSession,
  confirmNothingIsLost,
} from '../../services/session';

type Props = NativeStackScreenProps<RootStackParamList, 'ActiveSessions'>;

type DeviceSession = {
  id: string;
  session_id: string;
  device_name: string;
  device_type: string;
  created_at: string;
  last_active: string;
  is_current: boolean;
};

export default function ActiveSessionsScreen({ navigation }: Props) {
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiRequest('/api/auth/sessions');
      setSessions(response?.sessions ?? []);
    } catch (error) {
      Alert.alert('Error', 'Unable to load your active sessions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const formatDate = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Unknown';
    return date.toLocaleString();
  };

  const revokeSession = (session: DeviceSession) => {
    Alert.alert(
      'LOG OUT DEVICE',
      `Are you sure you want to log out ${session.device_name}?`,
      [
        { text: 'CANCEL', style: 'cancel' },
        {
          text: 'LOG OUT',
          style: 'destructive',
          onPress: async () => {
            try {
              setRevoking(session.session_id);

              if (session.is_current && !(await confirmNothingIsLost())) {
                return;
              }

              await apiRequest(
                `/api/auth/sessions/${encodeURIComponent(session.session_id)}`,
                'DELETE'
              );

              if (session.is_current) {
                await clearSession();
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'Welcome' }],
                });
                return;
              }

              await loadSessions();
              Alert.alert('Success', 'Device logged out successfully.');
            } catch (error) {
              Alert.alert('Error', 'Unable to log out this device.');
            } finally {
              setRevoking(null);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>‹  BACK</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>ACCOUNT SETTINGS</Text>
<Text style={styles.heading}>PRIVACY & SECURITY</Text>
<Text style={styles.subtitle}>
  Manage your password, devices and account security.
</Text>
<TouchableOpacity
  style={styles.changePasswordCard}
  onPress={() => navigation.navigate('ChangePassword')}
  activeOpacity={0.8}
>
  <View style={styles.securityIcon}>
    <Text style={{ fontSize: 22 }}>🔐</Text>
  </View>

  <View style={{ flex: 1 }}>
    <Text style={styles.securityTitle}>Change Password</Text>
    <Text style={styles.securitySubtitle}>
      Update your password to keep your account secure.
    </Text>
  </View>

  <Text style={styles.arrow}>›</Text>
</TouchableOpacity>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            Review your devices and log out of any session you don't recognise.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator
            size="large"
            color="#FF7043"
            style={styles.loader}
          />
        ) : sessions.length === 0 ? (
          <Text style={styles.emptyText}>
            No active sessions found.
          </Text>
        ) : (
          sessions.map((session) => (
            <View key={session.id} style={styles.sessionCard}>
              <View style={styles.deviceIcon}>
                <Text style={styles.deviceEmoji}>
                  {session.device_type?.toLowerCase() === 'ios' ? '📱' : '💻'}
                </Text>
              </View>

              <View style={styles.sessionInfo}>
                <Text style={styles.deviceName}>
                  {session.device_name || 'Unknown Device'}
                </Text>

                <Text style={styles.deviceType}>
                  {session.device_type?.toUpperCase() || 'DEVICE'}
                </Text>

                <Text style={styles.dateText}>
                  Last active: {formatDate(session.last_active)}
                </Text>

                <Text style={styles.dateText}>
                  Signed in: {formatDate(session.created_at)}
                </Text>

                {session.is_current && (
                  <Text style={styles.currentLabel}>THIS DEVICE</Text>
                )}

                <TouchableOpacity
                  style={styles.revokeButton}
                  disabled={revoking === session.session_id}
                  onPress={() => revokeSession(session)}
                >
                  <Text style={styles.revokeText}>
                    {revoking === session.session_id
                      ? 'LOGGING OUT...'
                      : 'LOG OUT DEVICE'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  content: {
    padding: 24,
    paddingBottom: 50,
  },
  backButton: {
    marginTop: 15,
    marginBottom: 35,
  },
  backText: {
    color: '#8B95A5',
    fontSize: 13,
    fontWeight: '800',
  },
  eyebrow: {
    color: '#FF7043',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    marginTop: 8,
  },
  subtitle: {
    color: '#8993A3',
    fontSize: 13,
    lineHeight: 21,
    marginTop: 12,
    marginBottom: 25,
  },
  infoBox: {
    backgroundColor: '#151923',
    borderWidth: 1,
    borderColor: '#2B303B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 25,
  },
  infoText: {
    color: '#B0B7C5',
    fontSize: 12,
    lineHeight: 19,
  },
  loader: {
    marginTop: 40,
  },
  emptyText: {
    color: '#8993A3',
    textAlign: 'center',
    marginTop: 35,
  },
  sessionCard: {
    flexDirection: 'row',
    backgroundColor: '#151923',
    borderWidth: 1,
    borderColor: '#2B303B',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  deviceIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#222938',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceEmoji: {
    fontSize: 23,
  },
  sessionInfo: {
    flex: 1,
    marginLeft: 14,
  },
  deviceName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  deviceType: {
    color: '#FF7043',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 5,
  },
  dateText: {
    color: '#8993A3',
    fontSize: 10,
    marginTop: 8,
  },
  currentLabel: {
    color: '#70D6A0',
    fontSize: 10,
    fontWeight: '900',
    marginTop: 10,
  },
  revokeButton: {
    alignSelf: 'flex-start',
    marginTop: 13,
    paddingVertical: 9,
    paddingHorizontal: 13,
    backgroundColor: '#291A1A',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#A63D36',
  },
  revokeText: {
    color: '#FF665C',
    fontSize: 10,
    fontWeight: '900',
  },
  refreshButton: {
    borderWidth: 1,
    borderColor: '#FF7043',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 15,
  },
  refreshText: {
    color: '#FF7043',
    fontWeight: '900',
    fontSize: 12,
    letterSpacing: 1,
  },
  changePasswordButton: {
  borderWidth: 1,
  borderColor: '#303744',
  borderRadius: 12,
  padding: 16,
  alignItems: 'center',
  marginTop: 12,
  backgroundColor: '#151923',
},
changePasswordText: {
  color: '#FFFFFF',
  fontSize: 12,
  fontWeight: '900',
  letterSpacing: 1,
},
changePasswordCard: {
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: '#151923',
  borderWidth: 1,
  borderColor: '#2B303B',
  borderRadius: 16,
  padding: 16,
  marginBottom: 20,
},
securityIcon: {
  width: 46,
  height: 46,
  borderRadius: 14,
  backgroundColor: '#222938',
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 13,
},
securityTitle: {
  color: '#FFFFFF',
  fontSize: 14,
  fontWeight: '800',
},
securitySubtitle: {
  color: '#8993A3',
  fontSize: 11,
  marginTop: 5,
  lineHeight: 17,
},
arrow: {
  color: '#FF7043',
  fontSize: 25,
  marginLeft: 8,
},
});
