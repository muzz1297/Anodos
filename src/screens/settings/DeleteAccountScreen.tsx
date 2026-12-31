import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiRequest } from '../../lib/api';
import { PLAY_SUBSCRIPTIONS } from '../../lib/compete';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { deleteVideosOf } from '../../services/liftVideos';
import { clearSession } from '../../services/session';
import { useWorkoutStore } from '../../store/workoutStore';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'DeleteAccount'>;

export default function DeleteAccountScreen({ navigation }: Props) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    // Only for the warning, which the text below also gives in short.
    apiRequest('/api/auth/me')
      .then(({ user }) => setSubscribed(user.compete.source === 'subscription'))
      .catch(() => undefined);
  }, []);

  const deleteAccount = async () => {
    setDeleting(true);

    try {
      await apiRequest('/api/auth/delete-account', 'POST', { password });
      deleteVideosOf(useWorkoutStore.getState().accountId);
      await clearSession();
      navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
      Alert.alert('Account deleted', 'Your account and its data are gone.');
    } catch (error) {
      setDeleting(false);
      Alert.alert(
        'Account not deleted',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  };

  const confirm = () => {
    if (!password) {
      Alert.alert('Enter your password', 'It shows that this is your account.');
      return;
    }

    Alert.alert(
      'DELETE YOUR ACCOUNT?',
      "Everything is deleted immediately. This can't be undone.",
      [
        { text: 'KEEP MY ACCOUNT', style: 'cancel' },
        { text: 'DELETE', style: 'destructive', onPress: deleteAccount },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          disabled={deleting}
        >
          <Text style={styles.backText}>‹  BACK</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>ACCOUNT</Text>
        <Text style={styles.title}>DELETE ACCOUNT</Text>
        <Text style={styles.text}>
          This deletes, immediately and for good:
        </Text>

        <View style={styles.card}>
          <Text style={styles.item}>•  Your profile, email address and photo</Text>
          <Text style={styles.item}>•  All your workouts and personal records</Text>
          <Text style={styles.item}>•  The videos you filmed on this phone</Text>
          <Text style={styles.item}>
            •  Your friendships, battles and challenges, also for your friends
          </Text>
        </View>

        {subscribed ? (
          <View style={[styles.card, styles.warning]}>
            <Text style={styles.warningTitle}>CANCEL YOUR SUBSCRIPTION FIRST</Text>
            <Text style={styles.item}>
              Deleting your account doesn't cancel it. Unless you cancel it in
              Google Play, you will keep being charged.
            </Text>
            <TouchableOpacity
              style={styles.playButton}
              onPress={() => Linking.openURL(PLAY_SUBSCRIPTIONS)}
            >
              <Text style={styles.playText}>OPEN GOOGLE PLAY</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={styles.text}>
            A subscription isn't cancelled by this. If you have one, cancel it in
            Google Play.
          </Text>
        )}

        <Text style={styles.label}>YOUR PASSWORD</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            value={password}
            onChangeText={setPassword}
            placeholder="Enter your password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!deleting}
          />
          <TouchableOpacity onPress={() => setVisible(!visible)}>
            <Text style={styles.showText}>{visible ? 'HIDE' : 'SHOW'}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.deleteButton, deleting && styles.disabled]}
          onPress={confirm}
          disabled={deleting}
        >
          {deleting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.deleteText}>DELETE MY ACCOUNT</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  content: { flexGrow: 1, padding: 24, paddingBottom: 45 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 10, marginBottom: 25 },
  backText: { color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  eyebrow: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: { color: colors.textPrimary, fontSize: 30, fontWeight: '900' },
  text: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    marginVertical: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  item: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  warning: { borderColor: '#A63D36', marginTop: 16 },
  warningTitle: {
    color: '#FF665C',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  playButton: {
    borderWidth: 1,
    borderColor: colors.textMuted,
    borderRadius: radii.button,
    paddingVertical: 13,
    alignItems: 'center',
  },
  playText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 22,
    marginBottom: 10,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingHorizontal: 15,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 16,
    color: colors.textPrimary,
    fontSize: 14,
  },
  showText: {
    color: colors.ember,
    fontSize: 11,
    fontWeight: '900',
    paddingLeft: 10,
  },
  deleteButton: {
    backgroundColor: '#B3261E',
    paddingVertical: 18,
    borderRadius: radii.button,
    alignItems: 'center',
    marginTop: 28,
  },
  disabled: { opacity: 0.6 },
  deleteText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
});
