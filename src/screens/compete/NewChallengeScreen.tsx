import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { apiRequest } from '../../lib/api';
import {
  CHALLENGE_LENGTHS,
  METRICS,
  type ChallengeMetric,
} from '../../lib/challenges';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { registerForNotifications } from '../../services/notificationService';
import { BattleScreen, C, styles } from './BattleScreen';

type Options = { rival_id: string; open_metrics: ChallengeMetric[] };

const ALL_METRICS = Object.keys(METRICS) as ChallengeMetric[];

function ChallengeForm({
  options: { rival_id, open_metrics },
  rivalName,
}: {
  options: Options;
  rivalName: string;
}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [metric, setMetric] = useState<ChallengeMetric | undefined>(
    ALL_METRICS.find((option) => !open_metrics.includes(option))
  );
  const [days, setDays] = useState(CHALLENGE_LENGTHS[0]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    try {
      setSending(true);
      setError('');
      await apiRequest(
        `/api/rivalry/${encodeURIComponent(rival_id)}/challenges`,
        'POST',
        { metric, days }
      );
      // They will want to know the answer.
      registerForNotifications(true);

      // Show the list without leaving this form behind it.
      const listIsOpen = navigation
        .getState()
        .routes.some(({ name }) => name === 'Challenges');

      if (listIsOpen) navigation.navigate('Challenges');
      else navigation.replace('Challenges');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
      setSending(false);
    }
  };

  return (
    <>
      <Text style={styles.sectionTitle}>THE CONTEST</Text>
      {ALL_METRICS.map((option) => {
        const { emoji, title, detail } = METRICS[option];
        const taken = open_metrics.includes(option);

        return (
          <TouchableOpacity
            key={option}
            style={[
              styles.rivalCard,
              option === metric && local.selected,
              taken && local.disabled,
            ]}
            disabled={taken}
            onPress={() => setMetric(option)}
            accessibilityRole="radio"
            accessibilityState={{ checked: option === metric, disabled: taken }}
          >
            <Text style={local.emoji}>{emoji}</Text>
            <View style={styles.rivalInfo}>
              <Text style={styles.rivalName}>{title}</Text>
              <Text style={styles.rivalUsername}>
                {taken ? `Already open with ${rivalName}.` : detail}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}

      <Text style={[styles.sectionTitle, local.spaced]}>HOW LONG</Text>
      <View style={local.row}>
        {CHALLENGE_LENGTHS.map((option) => (
          <TouchableOpacity
            key={option}
            style={[local.length, option === days && local.selected]}
            onPress={() => setDays(option)}
            accessibilityRole="radio"
            accessibilityState={{ checked: option === days }}
          >
            <Text
              style={[local.lengthText, option === days && { color: C.orange }]}
            >
              {option} DAYS
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={local.note}>
        It starts the day after {rivalName} accepts, so you both start from
        zero.
      </Text>

      {error ? <Text style={local.error}>{error}</Text> : null}

      <TouchableOpacity
        style={[local.button, (sending || !metric) && local.disabled]}
        onPress={send}
        disabled={sending || !metric}
      >
        <Text style={local.buttonText}>
          {sending ? 'SENDING...' : 'SEND CHALLENGE'}
        </Text>
      </TouchableOpacity>
    </>
  );
}

export default function NewChallengeScreen() {
  const { params } =
    useRoute<RouteProp<RootStackParamList, 'NewChallenge'>>();

  return (
    <BattleScreen<Options>
      title="CHALLENGE"
      emoji="🎯"
      question="WHO DO YOU WANT TO BEAT?"
      description="Pick someone from your gym circle, then choose the contest and how long it runs."
      chosenRival={params?.rival}
      endpoint={(rivalId) => `/api/rivalry/${rivalId}/challenges`}
    >
      {(options, rivalName) => (
        <ChallengeForm options={options} rivalName={rivalName} />
      )}
    </BattleScreen>
  );
}

const local = StyleSheet.create({
  selected: { borderColor: C.orange, backgroundColor: C.orangeSoft },
  disabled: { opacity: 0.5 },
  emoji: { fontSize: 22, marginRight: 14 },
  spaced: { marginTop: 18 },
  row: { flexDirection: 'row', gap: 8 },
  length: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    alignItems: 'center',
  },
  lengthText: { color: C.muted, fontSize: 11, fontWeight: '900' },
  note: { color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 18 },
  error: { color: '#FF7777', fontSize: 12, lineHeight: 18, marginTop: 14 },
  button: {
    backgroundColor: C.orange,
    paddingVertical: 16,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 22,
  },
  buttonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
