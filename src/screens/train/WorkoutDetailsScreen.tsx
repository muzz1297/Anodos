import { useWorkoutStore } from '../../store/workoutStore';
import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii } from '../../theme';

type Props = {
  navigation: any;
  route: {
    params: {
      workout: any;
    };
  };
};

export default function WorkoutDetailsScreen({
  navigation,
  route,
}: Props) {
  const workout = route.params.workout;

  const currentUnit = useWorkoutStore(
    (state) => state.unitPreference
  );


 const recordedUnit: 'kg' | 'lb' =
  workout.unitPreference === 'lb' ||
  workout.unit_preference === 'lb'
    ? 'lb'
    : 'kg';

const convertWeight = (value: string | number) => {
  const weight = Number(value);

  if (!Number.isFinite(weight)) return '—';

  if (recordedUnit === currentUnit) {
    return Number(weight.toFixed(2)).toString();
  }

  const converted =
    recordedUnit === 'kg'
      ? weight * 2.2046226218
      : weight / 2.2046226218;

  return Number(converted.toFixed(2)).toString();
};
  const completedSets = workout.exercises.reduce(
    (total: number, exercise: any) =>
      total +
      exercise.sets.filter((set: any) => set.isCompleted).length,
    0
  );

const totalVolume = workout.exercises.reduce(
  (total: number, exercise: any) => {
    if (exercise.isBodyweight) return total;

    return (
      total +
      exercise.sets.reduce((setTotal: number, set: any) => {
        if (!set.isCompleted) return setTotal;

        const weight = Number(convertWeight(set.weight));
        const reps = Number(set.reps);

        if (!Number.isFinite(weight) || !Number.isFinite(reps)) {
          return setTotal;
        }

        return setTotal + weight * reps;
      }, 0)
    );
  },
  0
);

  const formatDate = (date: string | number) => {
    return new Date(date).toLocaleString();
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }

    return `${minutes}m ${remainingSeconds}s`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹ BACK</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>ANODOS / WORKOUT HISTORY</Text>
        <Text style={styles.title}>{workout.workoutType}</Text>
        <Text style={styles.date}>
          {formatDate(workout.completedAt)}
        </Text>

        <View style={styles.statsCard}>
          <View style={styles.stat}>
            <Text style={styles.label}>DURATION</Text>
            <Text style={styles.statValue}>
              {formatDuration(workout.durationSeconds ?? 0)}
            </Text>
          </View>

          <View style={styles.stat}>
            <Text style={styles.label}>COMPLETED SETS</Text>
            <Text style={styles.statValue}>{completedSets}</Text>
          </View>

          <View style={styles.stat}>
            <Text style={styles.label}>TOTAL VOLUME</Text>
            <Text style={styles.statValue}>
              {Math.round(totalVolume).toLocaleString()}
            </Text>
            <Text style={styles.unit}>
             {currentUnit} × reps            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>EXERCISES</Text>

        {workout.exercises.map((exercise: any, index: number) => (
          <View key={exercise.exerciseId ?? index} style={styles.exerciseCard}>
            <Text style={styles.exerciseName}>{exercise.name}</Text>
            <Text style={styles.muscle}>
              {exercise.muscleGroup?.toUpperCase() ?? ''}
            </Text>

            <View style={styles.tableHeader}>
              <Text style={styles.setColumn}>SET</Text>
              <Text style={styles.valueColumn}>WEIGHT</Text>
              <Text style={styles.valueColumn}>REPS</Text>
              <Text style={styles.doneColumn}>DONE</Text>
            </View>

            {exercise.sets.map((set: any, setIndex: number) => (
              <View key={set.id ?? setIndex} style={styles.setRow}>
                <Text style={styles.setColumn}>{set.setNumber ?? setIndex + 1}</Text>

                <Text style={styles.valueColumn}>
                  {exercise.isBodyweight
                    ? 'Bodyweight'
                    : `${convertWeight(set.weight)} ${currentUnit}`}
                </Text>

                <Text style={styles.valueColumn}>
                  {set.reps || '—'}
                </Text>

                <Text
                  style={[
                    styles.doneColumn,
                    set.isCompleted && styles.completed,
                  ]}
                >
                  {set.isCompleted ? '✓' : '—'}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ground,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  backButton: {
    paddingVertical: 10,
    marginBottom: 20,
  },
  backText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  eyebrow: {
    color: colors.ember,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 30,
    fontWeight: '900',
    marginTop: 10,
  },
  date: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 8,
  },
  statsCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 16,
    marginTop: 24,
    gap: 18,
  },
  stat: {
    gap: 5,
  },
  label: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '900',
  },
  unit: {
    color: colors.textMuted,
    fontSize: 10,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 28,
    marginBottom: 14,
  },
  exerciseCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 15,
    marginBottom: 14,
  },
  exerciseName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '900',
  },
  muscle: {
    color: colors.ember,
    fontSize: 9,
    fontWeight: '800',
    marginTop: 5,
    marginBottom: 18,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  setColumn: {
    width: 38,
    color: colors.textMuted,
    fontSize: 10,
    textAlign: 'center',
  },
  valueColumn: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 10,
    textAlign: 'center',
  },
  doneColumn: {
    width: 40,
    color: colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  completed: {
    color: colors.ember,
    fontWeight: '900',
  },
});
