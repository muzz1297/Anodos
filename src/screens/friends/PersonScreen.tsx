import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiRequest } from '../../lib/api';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Person'>;

export default function PersonScreen({ navigation, route }: Props) {
  const { person, isFriend } = route.params;
  const name = person.name || person.username;
  const [busy, setBusy] = useState(false);

  const run = async (request: () => Promise<unknown>, failure: string) => {
    setBusy(true);

    try {
      await request();
      // Reloads the lists, where this person is gone now.
      navigation.navigate('MainTabs', { tab: 'FRIENDS' });
    } catch (error) {
      setBusy(false);
      Alert.alert(
        failure,
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  };

  const remove = () =>
    Alert.alert(
      `REMOVE ${name}?`,
      'You can add each other again later.',
      [
        { text: 'CANCEL', style: 'cancel' },
        {
          text: 'REMOVE',
          style: 'destructive',
          onPress: () =>
            run(
              () => apiRequest(`/api/friends/${person.unique_id}`, 'DELETE'),
              'Friend not removed'
            ),
        },
      ]
    );

  const block = () =>
    Alert.alert(
      `BLOCK ${name}?`,
      isFriend
        ? 'This also ends your friendship and deletes all challenges between you two.'
        : "You won't be able to find or contact each other.",
      [
        { text: 'CANCEL', style: 'cancel' },
        {
          text: 'BLOCK',
          style: 'destructive',
          onPress: () =>
            run(
              () =>
                apiRequest('/api/blocks', 'POST', {
                  unique_id: person.unique_id,
                }),
              'Not blocked'
            ),
        },
      ]
    );

  const actions = [
    ...(isFriend
      ? [
          {
            title: 'REMOVE FRIEND',
            text: "You no longer see each other's training, and running challenges end. They won't get a message about it.",
            onPress: remove,
          },
        ]
      : []),
    {
      title: 'BLOCK',
      text: "They can't find you, send you requests or see your training. They won't get a message about it. You can unblock them in Settings.",
      onPress: block,
    },
    {
      title: 'REPORT',
      text: "Tell us about a problem with this person. They won't know it was you.",
      onPress: () => navigation.navigate('Report', { person }),
    },
  ];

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

        <Text style={styles.title}>{name}</Text>
        <Text style={styles.username}>
          @{person.username} · {person.unique_id}
        </Text>

        {actions.map(({ title, text, onPress }) => (
          <View key={title} style={styles.card}>
            <Text style={styles.text}>{text}</Text>
            <TouchableOpacity
              style={[styles.button, busy && styles.disabled]}
              onPress={onPress}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>{title}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ground },
  content: { flexGrow: 1, padding: 24, paddingBottom: 45 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 10, marginBottom: 25 },
  backText: { color: colors.textMuted, fontSize: 13, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '900' },
  username: {
    color: colors.textMuted,
    fontSize: 14,
    marginTop: 8,
    marginBottom: 24,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 14,
    marginBottom: 14,
  },
  text: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  button: {
    borderWidth: 1,
    borderColor: '#A63D36',
    borderRadius: radii.button,
    paddingVertical: 14,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FF665C',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  disabled: { opacity: 0.6 },
});
