import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiRequest } from '../../lib/api';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Report'>;

// The server knows the same list.
const REASONS = [
  ['NAME', 'Offensive name or username'],
  ['HARASSMENT', 'Harassment or unwanted requests'],
  ['IMPERSONATION', 'Pretends to be someone else'],
  ['CHEATING', 'Made-up workouts'],
  ['UNDERAGE', 'Under 18'],
  ['OTHER', 'Something else'],
] as const;

export default function ReportScreen({ navigation, route }: Props) {
  const { person } = route.params;
  const name = person.name || person.username;
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);

  const block = async () => {
    try {
      await apiRequest('/api/blocks', 'POST', { unique_id: person.unique_id });
      navigation.navigate('MainTabs', { tab: 'FRIENDS' });
    } catch (error) {
      Alert.alert(
        'Not blocked',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  };

  const send = async () => {
    if (!reason) {
      Alert.alert('Choose a reason', 'What is the problem?');
      return;
    }

    if (reason === 'OTHER' && !details.trim()) {
      Alert.alert('Tell us more', 'Describe what is wrong.');
      return;
    }

    setSending(true);

    try {
      await apiRequest('/api/reports', 'POST', {
        unique_id: person.unique_id,
        reason,
        details,
      });
      navigation.goBack();
      Alert.alert(
        'Report sent',
        `Thank you, we will look into it. Do you also want to block ${name}?`,
        [
          { text: 'NOT NOW', style: 'cancel' },
          { text: 'BLOCK', style: 'destructive', onPress: block },
        ]
      );
    } catch (error) {
      setSending(false);
      Alert.alert(
        'Report not sent',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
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
        >
          <Text style={styles.backText}>‹  BACK</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>REPORT</Text>
        <Text style={styles.title}>{name}</Text>
        <Text style={styles.text}>
          What is the problem? They won't know it was you.
        </Text>

        {REASONS.map(([id, label]) => (
          <TouchableOpacity
            key={id}
            style={[styles.reason, reason === id && styles.chosen]}
            onPress={() => setReason(id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: reason === id }}
          >
            <Text style={styles.reasonText}>{label}</Text>
            {reason === id && <Text style={styles.check}>✓</Text>}
          </TouchableOpacity>
        ))}

        <TextInput
          style={styles.input}
          value={details}
          onChangeText={setDetails}
          placeholder={
            reason === 'OTHER' ? 'What is wrong?' : 'More details (optional)'
          }
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={1000}
          textAlignVertical="top"
        />

        <TouchableOpacity
          style={[styles.button, sending && styles.disabled]}
          onPress={send}
          disabled={sending}
        >
          {sending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>SEND REPORT</Text>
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
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '900' },
  text: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
    marginBottom: 20,
  },
  reason: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    padding: 16,
    marginBottom: 10,
  },
  chosen: { borderColor: colors.ember },
  reasonText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  check: { color: colors.ember, fontSize: 14, fontWeight: '900' },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    color: colors.textPrimary,
    fontSize: 14,
    padding: 16,
    minHeight: 110,
    marginTop: 8,
  },
  button: {
    backgroundColor: colors.ember,
    borderRadius: radii.button,
    paddingVertical: 17,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  disabled: { opacity: 0.6 },
});
