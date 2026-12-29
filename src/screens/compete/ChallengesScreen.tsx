import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { apiRequest } from '../../lib/api';
import {
  METRICS,
  showChallengeScore,
  type Challenge,
} from '../../lib/challenges';
import { plural, timeZoneQuery } from '../../lib/compete';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { registerForNotifications } from '../../services/notificationService';
import { useWorkoutStore } from '../../store/workoutStore';
import { C, ComparisonCard, styles } from './BattleScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'Challenges'>;
type Action = 'ACCEPT' | 'DECLINE' | 'WITHDRAW' | 'LEAVE';

const nameOf = ({ rival }: Challenge) => rival.name || rival.username;

const describe = (challenge: Challenge) => {
  const { phase, days, days_left, left_by_me } = challenge;
  const name = nameOf(challenge);

  switch (phase) {
    case 'PENDING':
      return `${days} days against ${name}`;
    case 'UPCOMING':
      return `${days} days against ${name}. Starts tomorrow.`;
    case 'ACTIVE':
      return days_left === 1
        ? `Against ${name}. Last day!`
        : `Against ${name}. ${plural(days_left, 'day')} left.`;
    case 'CLOSING':
      return `Against ${name}. Final tomorrow: workouts uploaded today still count.`;
    case 'DECLINED':
      return `${name} declined.`;
    case 'LEFT':
      return left_by_me ? `You left. Against ${name}.` : `${name} left.`;
    default:
      return `${days} days against ${name}`;
  }
};

export default function ChallengesScreen({ navigation, route }: Props) {
  const unit = useWorkoutStore((state) => state.unitPreference);
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      setError('');
      setChallenges((await apiRequest('/api/challenges')).challenges);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      // A notification can open this screen while it is already showing.
    }, [load, route.params])
  );

  const act = async (challenge: Challenge, action: Action) => {
    try {
      setBusyId(challenge.id);
      await apiRequest(
        `/api/challenges/${challenge.id}?${timeZoneQuery()}`,
        'PATCH',
        { action }
      );
      // They will want to know how it ends.
      if (action === 'ACCEPT') registerForNotifications(true);
    } catch (err) {
      Alert.alert(
        'Challenge',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      // Also after an error: the other person may have changed it.
      await load();
      setBusyId('');
    }
  };

  const confirmLeave = (challenge: Challenge) =>
    Alert.alert(
      'Leave this challenge?',
      `It ends for ${nameOf(challenge)} too, and nobody wins.`,
      [
        { text: 'Keep going', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => act(challenge, 'LEAVE'),
        },
      ]
    );

  const renderButton = (
    label: string,
    challenge: Challenge,
    onPress: () => void,
    primary = false
  ) => (
    <TouchableOpacity
      style={[
        local.button,
        primary && local.primary,
        busyId !== '' && { opacity: 0.5 },
      ]}
      disabled={busyId !== ''}
      onPress={onPress}
      accessibilityLabel={`${label}: ${METRICS[challenge.metric].title}, ${nameOf(challenge)}`}
    >
      <Text style={[local.buttonText, primary && { color: C.white }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const renderChallenge = (challenge: Challenge) => {
    const { metric, phase, scores } = challenge;
    const { emoji, title } = METRICS[metric];
    const lead = scores && scores.mine - scores.rival;

    return (
      <View key={challenge.id} style={local.item}>
        {scores && lead !== null ? (
          <ComparisonCard
            title={`${emoji}  ${title}`}
            detail={describe(challenge)}
            lead={phase === 'FINISHED' ? null : lead}
            note={lead > 0 ? 'YOU WON' : lead < 0 ? 'RIVAL WON' : 'A TIE'}
            mine={{
              label: 'YOU',
              value: showChallengeScore(metric, scores.mine, unit),
            }}
            theirs={{
              label: nameOf(challenge).toUpperCase(),
              value: showChallengeScore(metric, scores.rival, unit),
            }}
          />
        ) : (
          <View style={[styles.rivalCard, local.plainCard]}>
            <Text style={local.emoji}>{emoji}</Text>
            <View style={styles.rivalInfo}>
              <Text style={styles.rivalName}>{title}</Text>
              <Text style={styles.rivalUsername}>{describe(challenge)}</Text>
            </View>
          </View>
        )}

        {phase === 'PENDING' && (
          <View style={local.buttons}>
            {challenge.created_by_me ? (
              renderButton('WITHDRAW', challenge, () =>
                act(challenge, 'WITHDRAW')
              )
            ) : (
              <>
                {renderButton('DECLINE', challenge, () =>
                  act(challenge, 'DECLINE')
                )}
                {renderButton(
                  'ACCEPT',
                  challenge,
                  () => act(challenge, 'ACCEPT'),
                  true
                )}
              </>
            )}
          </View>
        )}

        {(phase === 'UPCOMING' || phase === 'ACTIVE') && (
          <View style={local.buttons}>
            {renderButton('LEAVE', challenge, () => confirmLeave(challenge))}
          </View>
        )}
      </View>
    );
  };

  const sections = [
    {
      title: 'YOUR INVITES',
      show: (c: Challenge) => c.phase === 'PENDING' && !c.created_by_me,
    },
    {
      title: 'IN PROGRESS',
      show: (c: Challenge) =>
        ['UPCOMING', 'ACTIVE', 'CLOSING'].includes(c.phase),
    },
    {
      title: 'WAITING FOR AN ANSWER',
      show: (c: Challenge) => c.phase === 'PENDING' && c.created_by_me,
    },
    {
      title: 'ENDED',
      show: (c: Challenge) => ['FINISHED', 'LEFT', 'DECLINED'].includes(c.phase),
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

        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>ANODOS / BATTLE ARENA</Text>
            <Text style={styles.title}>CHALLENGES</Text>
            <Text style={styles.subtitle}>PICK A CONTEST. SET THE CLOCK.</Text>
          </View>
          <View style={styles.headerIcon}>
            <Text style={styles.headerEmoji}>🎯</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[local.button, local.primary, local.newButton]}
          onPress={() => navigation.navigate('NewChallenge')}
        >
          <Text style={[local.buttonText, { color: C.white }]}>
            NEW CHALLENGE
          </Text>
        </TouchableOpacity>

        {error ? (
          <View style={styles.messageCard}>
            <Text style={styles.messageTitle}>CHALLENGES UNAVAILABLE</Text>
            <Text style={styles.messageText}>{error}</Text>
            <TouchableOpacity onPress={load}>
              <Text style={styles.retryText}>TRY AGAIN →</Text>
            </TouchableOpacity>
          </View>
        ) : !challenges ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={C.orange} />
          </View>
        ) : challenges.length === 0 ? (
          <View style={styles.messageCard}>
            <Text style={styles.messageTitle}>NO CHALLENGES YET</Text>
            <Text style={styles.messageText}>
              Challenge a friend to train more, lift more or do more reps than
              you.
            </Text>
          </View>
        ) : (
          sections.map(({ title, show }) => {
            const shown = challenges.filter(show);

            return (
              shown.length > 0 && (
                <View key={title} style={local.section}>
                  <Text style={styles.sectionTitle}>{title}</Text>
                  {shown.map(renderChallenge)}
                </View>
              )
            );
          })
        )}

        <Text style={styles.bottomText}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  section: { marginBottom: 14 },
  item: { marginBottom: 10 },
  plainCard: { marginBottom: 0 },
  emoji: { fontSize: 22, marginRight: 14 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
  button: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    alignItems: 'center',
  },
  primary: { backgroundColor: C.orange, borderColor: C.orange },
  newButton: { marginBottom: 26 },
  buttonText: {
    color: C.muted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
