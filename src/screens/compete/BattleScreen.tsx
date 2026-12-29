import React, { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { rivalryState } from '../../lib/compete';
import type { Rival } from '../../navigation/RootNavigator';

export const C = {
  bg: '#0B0E14',
  surface: '#141821',
  surface2: '#1B202C',
  border: '#262C3A',
  white: '#FFFFFF',
  muted: '#8B95A5',
  orange: '#FF713B',
  orangeSoft: 'rgba(255,113,59,0.12)',
  green: '#45D483',
};

type BattleScreenProps<T> = {
  title: string;
  emoji: string;
  question: string;
  description: string;
  /** Skips the rival selection. */
  chosenRival?: Rival;
  endpoint: (rivalId: string) => string;
  children: (data: T, rivalName: string) => ReactNode;
};

/** Pick a rival, load the battle, show it. The battle itself is `children`. */
export function BattleScreen<T>({
  title,
  emoji,
  question,
  description,
  chosenRival,
  endpoint,
  children,
}: BattleScreenProps<T>) {
  const navigation = useNavigation();
  const [rivals, setRivals] = useState<Rival[]>([]);
  const [loadingRivals, setLoadingRivals] = useState(true);
  const [rivalsError, setRivalsError] = useState('');
  const [selectedRival, setSelectedRival] = useState<Rival | null>(null);
  const [battle, setBattle] = useState<T | null>(null);
  const [error, setError] = useState('');
  const latestRequest = useRef(0);

  const loadRivals = async () => {
    try {
      setLoadingRivals(true);
      setRivalsError('');
      const response = await apiRequest('/api/friends');
      setRivals(response.friends);
    } catch (err) {
      console.warn('Battle friends error:', err);
      setRivalsError('Unable to load your gym circle.');
    } finally {
      setLoadingRivals(false);
    }
  };

  const selectRival = async (rival: Rival) => {
    // A slow answer for one rival must not show up under another.
    const request = ++latestRequest.current;

    setSelectedRival(rival);
    setBattle(null);
    setError('');

    try {
      const response = await apiRequest(
        endpoint(encodeURIComponent(rival.friend.unique_id))
      );

      if (request === latestRequest.current) setBattle(response);
    } catch (err) {
      if (request === latestRequest.current) {
        setError(err instanceof Error ? err.message : 'Please try again.');
      }
    }
  };

  useEffect(() => {
    loadRivals();
    if (chosenRival) selectRival(chosenRival);
  }, []);

  const header = (eyebrow: string, subtitle: string) => (
    <View style={styles.header}>
      <View>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <View style={styles.headerIcon}>
        <Text style={styles.headerEmoji}>{emoji}</Text>
      </View>
    </View>
  );

  const renderRivalSelection = () => (
    <>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.backText}>‹  BACK</Text>
      </TouchableOpacity>

      {header('ANODOS / BATTLE ARENA', 'CHOOSE YOUR RIVAL')}

      <View style={styles.introCard}>
        <Text style={styles.introTitle}>{question}</Text>
        <Text style={styles.introDescription}>{description}</Text>
      </View>

      <Text style={styles.sectionTitle}>YOUR GYM CIRCLE</Text>

      {loadingRivals ? (
        <View style={styles.messageCard}>
          <ActivityIndicator color={C.orange} />
          <Text style={styles.messageText}>Loading your rivals...</Text>
        </View>
      ) : rivalsError ? (
        <View style={styles.messageCard}>
          <Text style={styles.messageText}>{rivalsError}</Text>
          <TouchableOpacity onPress={loadRivals}>
            <Text style={styles.retryText}>TRY AGAIN →</Text>
          </TouchableOpacity>
        </View>
      ) : rivals.length === 0 ? (
        <View style={styles.messageCard}>
          <Text style={styles.messageTitle}>NO RIVALS YET</Text>
          <Text style={styles.messageText}>
            Connect with friends before starting your first battle.
          </Text>
        </View>
      ) : (
        rivals.map(rival => {
          const name = rival.friend.name || rival.friend.username;

          return (
            <TouchableOpacity
              key={rival.connectionId}
              style={styles.rivalCard}
              activeOpacity={0.8}
              onPress={() => selectRival(rival)}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {name.charAt(0).toUpperCase()}
                </Text>
              </View>

              <View style={styles.rivalInfo}>
                <Text style={styles.rivalName}>{name}</Text>
                <Text style={styles.rivalUsername}>
                  @{rival.friend.username}
                </Text>
                <Text style={styles.accessText}>
                  {rivalryState(rival.competeAccess)}
                </Text>
              </View>

              <Text style={styles.arrow}>→</Text>
            </TouchableOpacity>
          );
        })
      )}
    </>
  );

  const renderBattle = (rival: Rival) => (
    <>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => setSelectedRival(null)}
      >
        <Text style={styles.backText}>←  CHOOSE ANOTHER RIVAL</Text>
      </TouchableOpacity>

      {error ? (
        <View style={styles.messageCard}>
          <Text style={styles.messageTitle}>BATTLE UNAVAILABLE</Text>
          <Text style={styles.messageText}>{error}</Text>
          <TouchableOpacity onPress={() => selectRival(rival)}>
            <Text style={styles.retryText}>TRY AGAIN →</Text>
          </TouchableOpacity>
        </View>
      ) : battle ? (
        <>
          {header('ANODOS / HEAD TO HEAD', 'YOU VS YOUR RIVAL')}
          {children(battle, rival.friend.name || rival.friend.username)}
        </>
      ) : (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={C.orange} />
          <Text style={styles.messageText}>Loading the battle...</Text>
        </View>
      )}
    </>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {selectedRival ? renderBattle(selectedRival) : renderRivalSelection()}

        <Text style={styles.bottomText}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

export function ScoreCard({
  label,
  note,
  mine,
  theirs,
  rivalName,
}: {
  label: string;
  note: string;
  mine: number;
  theirs: number;
  rivalName: string;
}) {
  return (
    <View style={styles.scoreCard}>
      <Text style={styles.scoreEyebrow}>{label}</Text>

      <View style={styles.scoreRow}>
        <View style={styles.scoreSide}>
          <Text style={styles.scoreValue}>{mine}</Text>
          <Text style={styles.scoreName}>YOU</Text>
        </View>

        <Text style={styles.scoreDivider}>VS</Text>

        <View style={styles.scoreSide}>
          <Text style={styles.scoreValue}>{theirs}</Text>
          <Text style={styles.scoreName}>{rivalName.toUpperCase()}</Text>
        </View>
      </View>

      <Text style={styles.scoreNote}>{note}</Text>
    </View>
  );
}

type Side = { label: string; value: string; detail?: string };

/** `lead` is positive when the user is ahead, null when it can't be compared. */
export function ComparisonCard({
  title,
  detail,
  lead,
  note = 'NO COMPARISON',
  mine,
  theirs,
}: {
  title: string;
  detail: string;
  lead: number | null;
  note?: string;
  mine: Side;
  theirs: Side;
}) {
  const result =
    lead === null
      ? note
      : lead > 0
        ? 'YOU LEAD'
        : lead < 0
          ? 'RIVAL LEADS'
          : 'TIED';

  const renderSide = (side: Side) => (
    <View style={styles.side}>
      <Text style={styles.sideLabel}>{side.label}</Text>
      <Text style={styles.sideValue}>{side.value}</Text>
      {side.detail && <Text style={styles.sideDetail}>{side.detail}</Text>}
    </View>
  );

  return (
    <View style={styles.comparisonCard}>
      <View style={styles.comparisonHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.comparisonName}>{title}</Text>
          <Text style={styles.comparisonDetail}>{detail}</Text>
        </View>
        <Text
          style={[
            styles.resultText,
            ['YOU LEAD', 'YOU WON'].includes(result) && { color: C.green },
            ['RIVAL LEADS', 'RIVAL WON'].includes(result) && {
              color: C.orange,
            },
          ]}
        >
          {result}
        </Text>
      </View>

      <View style={styles.sidesRow}>
        {renderSide(mine)}
        <Text style={styles.vsText}>VS</Text>
        {renderSide(theirs)}
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 45,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  eyebrow: {
    color: C.muted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  title: {
    color: C.white,
    fontSize: 32,
    fontWeight: '900',
    marginTop: 7,
  },
  subtitle: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 6,
  },
  headerIcon: {
    width: 50,
    height: 50,
    borderRadius: 17,
    backgroundColor: C.orangeSoft,
    borderWidth: 1,
    borderColor: 'rgba(255,113,59,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerEmoji: {
    fontSize: 23,
    color: C.orange,
  },
  introCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 18,
    marginBottom: 28,
  },
  introTitle: {
    color: C.white,
    fontSize: 17,
    fontWeight: '900',
  },
  introDescription: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 9,
  },
  sectionTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 14,
  },
  rivalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 17,
    padding: 15,
    marginBottom: 11,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: C.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  avatarText: {
    color: C.orange,
    fontSize: 22,
    fontWeight: '900',
  },
  rivalInfo: {
    flex: 1,
  },
  rivalName: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  rivalUsername: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },
  accessText: {
    color: C.green,
    fontSize: 9,
    fontWeight: '800',
    marginTop: 6,
  },
  arrow: {
    color: C.orange,
    fontSize: 22,
    fontWeight: '800',
  },
  messageCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  messageTitle: {
    color: C.white,
    fontSize: 14,
    fontWeight: '900',
  },
  messageText: {
    color: C.muted,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 9,
  },
  retryText: {
    color: C.orange,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 15,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    marginBottom: 18,
  },
  backText: {
    color: C.orange,
    fontSize: 10,
    fontWeight: '900',
  },
  scoreCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    padding: 18,
    marginBottom: 28,
  },
  scoreEyebrow: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 18,
  },
  scoreSide: {
    flex: 1,
    alignItems: 'center',
  },
  scoreValue: {
    color: C.white,
    fontSize: 35,
    fontWeight: '900',
  },
  scoreName: {
    color: C.muted,
    fontSize: 9,
    fontWeight: '900',
    marginTop: 5,
    textAlign: 'center',
  },
  scoreDivider: {
    color: C.orange,
    fontSize: 13,
    fontWeight: '900',
  },
  scoreNote: {
    color: C.muted,
    fontSize: 9,
    textAlign: 'center',
    marginTop: 18,
  },
  comparisonCard: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
  },
  comparisonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 17,
  },
  comparisonName: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  comparisonDetail: {
    color: C.muted,
    fontSize: 9,
    marginTop: 5,
  },
  resultText: {
    color: C.muted,
    fontSize: 8,
    fontWeight: '900',
  },
  sidesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 14,
  },
  side: {
    flex: 1,
    alignItems: 'center',
  },
  sideLabel: {
    color: C.muted,
    fontSize: 8,
    fontWeight: '800',
    textAlign: 'center',
  },
  sideValue: {
    color: C.white,
    fontSize: 21,
    fontWeight: '900',
    marginTop: 7,
  },
  sideDetail: {
    color: C.muted,
    fontSize: 9,
    marginTop: 4,
  },
  vsText: {
    color: C.orange,
    fontSize: 10,
    fontWeight: '900',
  },
  loadingContainer: {
    paddingVertical: 70,
    alignItems: 'center',
    gap: 14,
  },
  bottomText: {
    color: '#596477',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
    marginTop: 30,
  },
});
