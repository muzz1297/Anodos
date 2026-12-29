
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../../lib/api';
import { formatWeight } from '../../lib/units';
import type {
  Rival,
  RootStackParamList,
} from '../../navigation/RootNavigator';

const C = {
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

type PersonalRecord = {
  id: string;
  user_id: string;
  exercise_id: string;
  weight: number;
  reps: number;
  achieved_at: string;
  exercise: {
    exercise_id: string;
    name: string;
    muscle_group: string;
    is_bodyweight: boolean;
  };
};

type BattleResponse = {
  currentUserRecords: PersonalRecord[];
  rivalRecords: PersonalRecord[];
  currentUserUnitPreference: 'kg' | 'lb';
  rivalUnitPreference: 'kg' | 'lb';
};

// Same rule the server uses for records: heavier wins, then more reps.
// Bodyweight exercises have no weight, so there the reps decide.
const compareRecords = (mine: PersonalRecord, theirs: PersonalRecord) =>
  mine.weight - theirs.weight || mine.reps - theirs.reps;

const formatRecord = (record: PersonalRecord, unit: 'kg' | 'lb') =>
  record.exercise.is_bodyweight
    ? 'Bodyweight'
    : `${formatWeight(record.weight, unit)} ${unit}`;

export default function PRBattlesScreen() {
  const chosenRival =
    useRoute<RouteProp<RootStackParamList, 'PRBattles'>>().params?.rival;

  const [rivals, setRivals] = useState<Rival[]>([]);
  const [loadingRivals, setLoadingRivals] = useState(true);
  const [selectedRival, setSelectedRival] = useState<Rival | null>(null);
  const [battleData, setBattleData] = useState<BattleResponse | null>(null);
  const [loadingBattle, setLoadingBattle] = useState(false);
  const [rivalsError, setRivalsError] = useState('');
  const [error, setError] = useState('');

  const loadRivals = async () => {
    try {
      setLoadingRivals(true);
      setRivalsError('');
      const response = await apiRequest('/api/friends');
      setRivals(response.friends || []);
    } catch (err) {
      console.error('PR battle friends error:', err);
      setRivalsError('Unable to load your gym circle.');
    } finally {
      setLoadingRivals(false);
    }
  };

  useEffect(() => {
    loadRivals();
    if (chosenRival) selectRival(chosenRival);
  }, []);

  const selectRival = async (rival: Rival) => {
    setSelectedRival(rival);
    setBattleData(null);
    setError('');

    if (
      !rival.competeAccess?.currentUser ||
      !rival.competeAccess?.friend
    ) {
      setError('Both users need ANODOS COMPETE access to battle.');
      return;
    }

    try {
      setLoadingBattle(true);

      const response = await apiRequest(
        `/api/rivalry/${encodeURIComponent(
          rival.friend.unique_id
        )}/pr-battles`
      );

      setBattleData(response);
    } catch (err: any) {
      console.error('PR battle loading error:', err);

      setError(
        err?.message || 'Unable to load personal records. Please try again.'
      );
    } finally {
      setLoadingBattle(false);
    }
  };

  const goBack = () => {
    setSelectedRival(null);
    setBattleData(null);
    setError('');
  };

  const getComparisons = () => {
    if (!battleData) return [];

    const myRecords = new Map(
      battleData.currentUserRecords.map(record => [
        record.exercise_id,
        record,
      ])
    );

    const rivalRecords = new Map(
      battleData.rivalRecords.map(record => [
        record.exercise_id,
        record,
      ])
    );

    const exerciseIds = new Set([
      ...myRecords.keys(),
      ...rivalRecords.keys(),
    ]);

    return Array.from(exerciseIds)
      .map(id => ({
        myRecord: myRecords.get(id),
        rivalRecord: rivalRecords.get(id),
      }))
      .sort((a, b) => {
        const aDate = Math.max(
          a.myRecord ? new Date(a.myRecord.achieved_at).getTime() : 0,
          a.rivalRecord ? new Date(a.rivalRecord.achieved_at).getTime() : 0
        );
        const bDate = Math.max(
          b.myRecord ? new Date(b.myRecord.achieved_at).getTime() : 0,
          b.rivalRecord ? new Date(b.rivalRecord.achieved_at).getTime() : 0
        );
        return bDate - aDate;
      });
  };

  const renderRivalSelection = () => (
    <>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>ANODOS / BATTLE ARENA</Text>
          <Text style={styles.title}>PR BATTLES</Text>
          <Text style={styles.subtitle}>CHOOSE YOUR RIVAL</Text>
        </View>
        <View style={styles.headerIcon}>
          <Text style={styles.headerEmoji}>🏋️</Text>
        </View>
      </View>

      <View style={styles.introCard}>
        <Text style={styles.introTitle}>WHO LIFTS HEAVIER?</Text>
        <Text style={styles.introDescription}>
          Select someone from your gym circle to compare personal records
          exercise by exercise.
        </Text>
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
            Connect with friends before starting your first PR battle.
          </Text>
        </View>
      ) : (
        rivals.map(rival => {
          const active =
            rival.competeAccess?.currentUser === true &&
            rival.competeAccess?.friend === true;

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
                  {active ? 'COMPETE ACTIVE' : 'COMPETE LOCKED'}
                </Text>
              </View>

              <Text style={styles.arrow}>→</Text>
            </TouchableOpacity>
          );
        })
      )}
    </>
  );

  const renderBattle = () => {
    const comparisons = getComparisons();
    const rivalName =
      selectedRival?.friend.name ||
      selectedRival?.friend.username ||
      'Rival';

    const myWins = comparisons.filter(
      item =>
        item.myRecord &&
        item.rivalRecord &&
        compareRecords(item.myRecord, item.rivalRecord) > 0
    ).length;

    const rivalWins = comparisons.filter(
      item =>
        item.myRecord &&
        item.rivalRecord &&
        compareRecords(item.myRecord, item.rivalRecord) < 0
    ).length;

    return (
      <>
        <TouchableOpacity style={styles.backButton} onPress={goBack}>
          <Text style={styles.backText}>←  CHOOSE ANOTHER RIVAL</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>ANODOS / HEAD TO HEAD</Text>
            <Text style={styles.title}>PR BATTLE</Text>
            <Text style={styles.subtitle}>PERSONAL RECORD COMPARISON</Text>
          </View>
          <View style={styles.headerIcon}>
            <Text style={styles.headerEmoji}>⚔</Text>
          </View>
        </View>

        <View style={styles.scoreCard}>
          <Text style={styles.scoreEyebrow}>EXERCISES WON</Text>

          <View style={styles.scoreRow}>
            <View style={styles.scoreSide}>
              <Text style={styles.scoreValue}>{myWins}</Text>
              <Text style={styles.scoreName}>YOU</Text>
            </View>

            <Text style={styles.scoreDivider}>VS</Text>

            <View style={styles.scoreSide}>
              <Text style={styles.scoreValue}>{rivalWins}</Text>
              <Text style={styles.scoreName}>
                {rivalName.toUpperCase()}
              </Text>
            </View>
          </View>

          <Text style={styles.scoreNote}>
            Based on matching exercises with recorded PRs.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>EXERCISE COMPARISONS</Text>

        {comparisons.length === 0 ? (
          <View style={styles.messageCard}>
            <Text style={styles.messageTitle}>NO RECORDS YET</Text>
            <Text style={styles.messageText}>
              Neither user has recorded a personal record for comparison.
            </Text>
          </View>
        ) : (
          comparisons.map((item, index) => {
            const mine = item.myRecord;
            const theirs = item.rivalRecord;
            const exercise =
              mine?.exercise.name || theirs?.exercise.name || 'Exercise';

            let result = 'NO COMPARISON';

            if (mine && theirs) {
              const lead = compareRecords(mine, theirs);

              if (lead > 0) result = 'YOU LEAD';
              else if (lead < 0) result = 'RIVAL LEADS';
              else result = 'TIED';
            } else if (mine) {
              result = 'ONLY YOUR PR';
            } else if (theirs) {
              result = 'ONLY RIVAL PR';
            }

            return (
              <View key={index} style={styles.comparisonCard}>
                <View style={styles.exerciseHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.exerciseName}>{exercise}</Text>
                    <Text style={styles.muscleGroup}>
                      {mine?.exercise.muscle_group ||
                        theirs?.exercise.muscle_group ||
                        'Exercise'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.resultText,
                      result === 'YOU LEAD' && { color: C.green },
                      result === 'RIVAL LEADS' && { color: C.orange },
                    ]}
                  >
                    {result}
                  </Text>
                </View>

                <View style={styles.recordRow}>
                  <View style={styles.recordSide}>
                    <Text style={styles.recordLabel}>YOUR PR</Text>
                    <Text style={styles.recordWeight}>
                    {mine
                      ? formatRecord(mine, battleData?.currentUserUnitPreference || 'kg')
                      : '—'}
                    </Text>
                    {mine && (
                      <Text style={styles.recordReps}>
                        {mine.reps} reps
                      </Text>
                    )}
                  </View>

                  <Text style={styles.vsText}>VS</Text>

                  <View style={styles.recordSide}>
                    <Text style={styles.recordLabel}>
                      {rivalName.toUpperCase()} PR
                    </Text>
                    <Text style={styles.recordWeight}>
                     {theirs
                        ? formatRecord(theirs, battleData?.rivalUnitPreference || 'kg')
                        : '—'}
                    </Text>
                    {theirs && (
                      <Text style={styles.recordReps}>
                        {theirs.reps} reps
                      </Text>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}
      </>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {selectedRival ? (
          loadingBattle ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={C.orange} />
              <Text style={styles.messageText}>
                Loading personal records...
              </Text>
            </View>
          ) : error ? (
            <>
              <TouchableOpacity style={styles.backButton} onPress={goBack}>
                <Text style={styles.backText}>←  CHOOSE ANOTHER RIVAL</Text>
              </TouchableOpacity>
              <View style={styles.messageCard}>
                <Text style={styles.messageTitle}>BATTLE UNAVAILABLE</Text>
                <Text style={styles.messageText}>{error}</Text>
              </View>
            </>
          ) : (
            renderBattle()
          )
        ) : (
          renderRivalSelection()
        )}

        <Text style={styles.bottomText}>
          BUILT BY DISCIPLINE. PROVEN BY CONSISTENCY.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 17,
  },
  exerciseName: {
    color: C.white,
    fontSize: 13,
    fontWeight: '900',
  },
  muscleGroup: {
    color: C.muted,
    fontSize: 9,
    marginTop: 5,
  },
  resultText: {
    color: C.muted,
    fontSize: 8,
    fontWeight: '900',
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 14,
  },
  recordSide: {
    flex: 1,
    alignItems: 'center',
  },
  recordLabel: {
    color: C.muted,
    fontSize: 8,
    fontWeight: '800',
    textAlign: 'center',
  },
  recordWeight: {
    color: C.white,
    fontSize: 21,
    fontWeight: '900',
    marginTop: 7,
  },
  recordReps: {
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
