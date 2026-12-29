import React from 'react';
import { Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';

import { formatWeight } from '../../lib/units';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import {
  BattleScreen,
  ComparisonCard,
  ScoreCard,
  styles,
} from './BattleScreen';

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

type PRBattle = {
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

// Most recent records first.
function getComparisons(battle: PRBattle) {
  const myRecords = new Map(
    battle.currentUserRecords.map(record => [
      record.exercise_id,
      record,
    ])
  );

  const rivalRecords = new Map(
    battle.rivalRecords.map(record => [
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
}

export default function PRBattlesScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList, 'PRBattles'>>();

  return (
    <BattleScreen<PRBattle>
      title="PR BATTLES"
      emoji="🏋️"
      question="WHO LIFTS HEAVIER?"
      description="Select someone from your gym circle to compare personal records exercise by exercise."
      chosenRival={params?.rival}
      endpoint={(rivalId) => `/api/rivalry/${rivalId}/pr-battles`}
    >
      {(battle, rivalName) => {
        const comparisons = getComparisons(battle).map(
          ({ myRecord, rivalRecord }) => ({
            myRecord,
            rivalRecord,
            lead:
              myRecord && rivalRecord
                ? compareRecords(myRecord, rivalRecord)
                : null,
          })
        );

        return (
          <>
            <ScoreCard
              label="EXERCISES WON"
              note="Based on matching exercises with recorded PRs."
              mine={comparisons.filter(({ lead }) => (lead ?? 0) > 0).length}
              theirs={comparisons.filter(({ lead }) => (lead ?? 0) < 0).length}
              rivalName={rivalName}
            />

            <Text style={styles.sectionTitle}>EXERCISE COMPARISONS</Text>

            {comparisons.length === 0 && (
              <View style={styles.messageCard}>
                <Text style={styles.messageTitle}>NO RECORDS YET</Text>
                <Text style={styles.messageText}>
                  Neither user has recorded a personal record for comparison.
                </Text>
              </View>
            )}

            {comparisons.map(({ myRecord, rivalRecord, lead }) => {
              const { exercise, exercise_id } = (myRecord ?? rivalRecord)!;

              return (
                <ComparisonCard
                  key={exercise_id}
                  title={exercise.name}
                  detail={exercise.muscle_group}
                  lead={lead}
                  note={myRecord ? 'ONLY YOUR PR' : 'ONLY RIVAL PR'}
                  mine={{
                    label: 'YOUR PR',
                    value: myRecord
                      ? formatRecord(myRecord, battle.currentUserUnitPreference)
                      : '—',
                    detail: myRecord && `${myRecord.reps} reps`,
                  }}
                  theirs={{
                    label: `${rivalName.toUpperCase()} PR`,
                    value: rivalRecord
                      ? formatRecord(rivalRecord, battle.rivalUnitPreference)
                      : '—',
                    detail: rivalRecord && `${rivalRecord.reps} reps`,
                  }}
                />
              );
            })}
          </>
        );
      }}
    </BattleScreen>
  );
}
