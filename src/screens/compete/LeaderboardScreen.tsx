import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { apiRequest } from '../../lib/api';
import {
  plural,
  showScore,
  timeZoneQuery,
  type Consistency,
} from '../../lib/compete';
import { C, styles } from './BattleScreen';

type Player = Consistency & {
  unique_id: string;
  username: string;
  name: string | null;
  is_me: boolean;
  records_last_30: number;
};

type Leaderboard = { players: Player[]; friends_without_compete: number };

const RANKINGS = [
  {
    key: 'days_last_30',
    label: 'TRAINING DAYS',
    note: 'Days trained in the last 30 days.',
    unit: 'day',
  },
  {
    key: 'streak_days',
    label: 'STREAK',
    note: 'Days trained without missing one. Rest days are fine.',
    unit: 'day',
  },
  {
    key: 'records_last_30',
    label: 'RECORDS',
    note: 'Exercises with a new personal record in the last 30 days.',
    unit: 'PR',
  },
] as const;

export default function LeaderboardScreen() {
  const navigation = useNavigation();
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [error, setError] = useState('');
  const [ranking, setRanking] = useState<(typeof RANKINGS)[number]>(
    RANKINGS[0]
  );

  const load = useCallback(async () => {
    try {
      setError('');
      setBoard(await apiRequest(`/api/leaderboard?${timeZoneQuery()}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { key, note, unit } = ranking;
  const scoreOf = (player: Player) => player[key] ?? 0;
  const players = [...(board?.players ?? [])].sort(
    (a, b) => scoreOf(b) - scoreOf(a)
  );
  // Equal scores share a rank: 1, 2, 2, 4.
  const rankOf = (player: Player) =>
    players.findIndex((other) => scoreOf(other) === scoreOf(player)) + 1;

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
            <Text style={styles.title}>LEADERBOARD</Text>
            <Text style={styles.subtitle}>YOU AND YOUR GYM CIRCLE</Text>
          </View>
          <View style={styles.headerIcon}>
            <Text style={styles.headerEmoji}>📊</Text>
          </View>
        </View>

        {error ? (
          <View style={styles.messageCard}>
            <Text style={styles.messageTitle}>LEADERBOARD UNAVAILABLE</Text>
            <Text style={styles.messageText}>{error}</Text>
            <TouchableOpacity onPress={load}>
              <Text style={styles.retryText}>TRY AGAIN →</Text>
            </TouchableOpacity>
          </View>
        ) : !board ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={C.orange} />
          </View>
        ) : (
          <>
            <View style={local.tabs}>
              {RANKINGS.map((option) => {
                const selected = option.key === key;

                return (
                  <TouchableOpacity
                    key={option.key}
                    style={[local.tab, selected && local.tabSelected]}
                    onPress={() => setRanking(option)}
                  >
                    <Text
                      style={[local.tabText, selected && local.tabTextSelected]}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={local.note}>{note}</Text>

            {players.map((player) => {
              const name = player.name || player.username;

              return (
                <View
                  key={player.unique_id}
                  style={[styles.rivalCard, player.is_me && local.me]}
                >
                  <Text style={local.rank}>{rankOf(player)}</Text>

                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.rivalInfo}>
                    <Text style={styles.rivalName}>
                      {player.is_me ? `${name} (YOU)` : name}
                    </Text>
                    <Text style={styles.rivalUsername}>@{player.username}</Text>
                  </View>

                  <Text style={local.score}>{showScore(player[key], unit)}</Text>
                </View>
              );
            })}

            {board.friends_without_compete > 0 && (
              <Text style={styles.messageText}>
                {plural(board.friends_without_compete, 'friend')} without
                ANODOS COMPETE not shown.
              </Text>
            )}

            {board.players.length === 1 &&
              board.friends_without_compete === 0 && (
                <Text style={styles.messageText}>
                  Connect with friends to have someone to beat.
                </Text>
              )}
          </>
        )}

        <Text style={styles.bottomText}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tab: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    alignItems: 'center',
  },
  tabSelected: {
    borderColor: C.orange,
    backgroundColor: C.orangeSoft,
  },
  tabText: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '900',
  },
  tabTextSelected: {
    color: C.orange,
  },
  note: {
    color: C.muted,
    fontSize: 11,
    marginBottom: 16,
  },
  me: {
    borderColor: C.orange,
  },
  rank: {
    color: C.white,
    fontSize: 17,
    fontWeight: '900',
    width: 30,
  },
  score: {
    color: C.orange,
    fontSize: 14,
    fontWeight: '900',
  },
});
