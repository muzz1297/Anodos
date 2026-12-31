import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiRequest } from '../../lib/api';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { colors, radii } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Help'>;

const QUESTIONS = [
  {
    question: 'My workout says WAITING TO UPLOAD',
    answer:
      "It is saved on this phone and uploads by itself when you open the app with an internet connection. Don't log out or remove the app before that.",
  },
  {
    question: 'How does the camera count my reps?',
    answer:
      'Add Push-Ups or Pull-Ups to a workout and tap CAMERA next to a set. Put your phone where it sees your arms and body, start with straight arms, and it beeps for every full rep. Nobody else should be in the picture. You can correct the number afterwards. That video is never saved.',
  },
  {
    question: 'How do I film a set?',
    answer:
      'Tap FILM next to the set in your workout. The weight you enter is shown at the start of the video. Videos have no sound and can be up to 2 minutes long. If the set becomes a personal record, you can watch it under Personal Records, along with everything else you filmed. Videos are only on this phone. They are gone if you remove the app or change phones.',
  },
  {
    question: 'How does my streak work?',
    answer:
      'It counts the days you trained. Your rest days never break it, but missing any other day does. Choose your rest days under Settings > Rest Days.',
  },
  {
    question: 'How do I add a friend?',
    answer:
      "Open FRIENDS and search for their username or ANODOS ID. They have to accept your request. Your own ANODOS ID is on your profile.",
  },
  {
    question: 'How do I remove, block or report someone?',
    answer:
      "Tap ••• next to their name in FRIENDS. They won't get a message about it. You can unblock people under Settings > Blocked People.",
  },
  {
    question: "Why can't I battle a friend?",
    answer:
      'Both of you need COMPETE. Everyone gets one free month, which starts from the COMPETE tab.',
  },
  {
    question: 'When do I get the result of a challenge?',
    answer:
      'Two days after its last day, from 9 in the morning. The day in between leaves time to upload workouts you logged offline.',
  },
  {
    question: "I don't get notifications",
    answer:
      "Open Settings > Notifications to turn them on. If they are on, check that your phone's own settings don't block ANODOS.",
  },
  {
    question: "I paid, but COMPETE is still locked",
    answer:
      'Open Settings > Compete Subscription and tap RESTORE PURCHASE. Your phone has to use the Google account that paid.',
  },
  {
    question: 'How do I cancel my subscription?',
    answer:
      'Open Settings > Compete Subscription and tap MANAGE OR CANCEL. You keep COMPETE until the end of the time you paid for.',
  },
  {
    question: 'How do I delete my account?',
    answer:
      "Open Settings > Delete Account. It deletes everything for good. It doesn't cancel a subscription, so do that first.",
  },
];

export default function HelpScreen({ navigation }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const [state, setState] = useState<'LOADING' | 'FAILED' | 'READY'>('LOADING');
  const [email, setEmail] = useState<string | null>(null);

  const loadEmail = useCallback(async () => {
    setState('LOADING');

    try {
      setEmail((await apiRequest('/api/support')).email);
      setState('READY');
    } catch {
      setState('FAILED');
    }
  }, []);

  useEffect(() => {
    loadEmail();
  }, [loadEmail]);

  const writeEmail = async () => {
    // The user sees this in the email and can remove it.
    const details = [
      `ANODOS ${Constants.expoConfig?.version ?? ''}`.trim(),
      `${Device.osName ?? ''} ${Device.osVersion ?? ''}`.trim(),
      Device.modelName,
    ]
      .filter(Boolean)
      .join(', ');

    try {
      await Linking.openURL(
        `mailto:${email}?subject=${encodeURIComponent('Help with ANODOS')}` +
          `&body=${encodeURIComponent(`\n\n---\n${details}`)}`
      );
    } catch {
      Alert.alert('No email app found', `Write to us at ${email}`);
    }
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

        <Text style={styles.eyebrow}>SUPPORT</Text>
        <Text style={styles.title}>HELP & SUPPORT</Text>

        <View style={styles.card}>
          {QUESTIONS.map(({ question, answer }, index) => (
            <View key={question} style={index > 0 && styles.line}>
              <TouchableOpacity
                style={styles.question}
                onPress={() => setOpen(open === index ? null : index)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open === index }}
              >
                <Text style={styles.questionText}>{question}</Text>
                <Text style={styles.sign}>{open === index ? '−' : '+'}</Text>
              </TouchableOpacity>
              {open === index && <Text style={styles.answer}>{answer}</Text>}
            </View>
          ))}
        </View>

        <Text style={styles.label}>STILL STUCK?</Text>

        {state === 'LOADING' ? (
          <ActivityIndicator color={colors.ember} />
        ) : state === 'FAILED' ? (
          <>
            <Text style={styles.text}>
              Our email address couldn't be loaded. Check your connection.
            </Text>
            <TouchableOpacity style={styles.button} onPress={loadEmail}>
              <Text style={styles.buttonText}>TRY AGAIN</Text>
            </TouchableOpacity>
          </>
        ) : email ? (
          <>
            <Text style={styles.text}>
              Tell us what happened and what you expected. A screenshot helps.
            </Text>
            <TouchableOpacity style={styles.button} onPress={writeEmail}>
              <Text style={styles.buttonText}>EMAIL US</Text>
            </TouchableOpacity>
            <Text style={styles.address} selectable>
              {email}
            </Text>
          </>
        ) : (
          <Text style={styles.text}>
            Email support isn't available yet.
          </Text>
        )}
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
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '900',
    marginBottom: 24,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  line: { borderTopWidth: 1, borderTopColor: colors.border },
  question: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
  },
  questionText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  sign: { color: colors.ember, fontSize: 20, fontWeight: '700' },
  answer: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    paddingBottom: 16,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 30,
    marginBottom: 10,
  },
  text: { color: colors.textMuted, fontSize: 14, lineHeight: 21 },
  button: {
    backgroundColor: colors.ember,
    paddingVertical: 17,
    borderRadius: radii.button,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  address: {
    color: colors.textPrimary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 14,
  },
});
