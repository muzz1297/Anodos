
import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { apiRequest } from '../../lib/api';
import { useWorkoutStore } from '../../store/workoutStore';
import { colors, radii } from '../../theme';
import type { RootStackParamList } from '../../navigation/RootNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkoutHistory'>;

type HistoryWorkout = {
  id: string;
  workoutType: string;
  completedAt: number;
  durationSeconds: number;
  unitPreference?: 'kg' | 'lb';
  exercises: {
    exerciseId?: string;
    name: string;
    muscleGroup?: string;
    isBodyweight?: boolean;
    sets: {
      id?: string;
      setNumber?: number;
      isCompleted: boolean;
      weight: string;
      reps: string;
    }[];
  }[];
};

type DateFilter = 'ALL' | '7' | '30';

const asNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeCloudWorkout = (row: any): HistoryWorkout | null => {
  if (!row || typeof row !== 'object') return null;

  const rawExercises = Array.isArray(row.exercises) ? row.exercises : [];

  const exercises = rawExercises.map((entry: any) => {
    const exerciseInfo = entry.exercise ?? entry.exerciseRecord ?? entry;
    const rawSets = Array.isArray(entry.sets) ? entry.sets : [];

    return {
      exerciseId: String(
        entry.exerciseId ?? entry.exercise_id ?? exerciseInfo.id ?? ''
      ),
      name: String(
        exerciseInfo.name ?? entry.name ?? 'Exercise'
      ),
      muscleGroup: String(
        exerciseInfo.muscleGroup ?? exerciseInfo.muscle_group ?? ''
      ),
      isBodyweight: Boolean(
        exerciseInfo.isBodyweight ??
        exerciseInfo.is_bodyweight ??
        entry.isBodyweight ??
        entry.is_bodyweight
      ),
      sets: rawSets.map((set: any, index: number) => ({
        id: String(set.id ?? `${index}`),
        setNumber: asNumber(set.setNumber ?? set.set_number, index + 1),
        isCompleted: Boolean(set.isCompleted ?? set.is_completed),
        weight: String(set.weight ?? '0'),
        reps: String(set.reps ?? '0'),
      })),
    };
  });

  const dateValue =
    row.completedAt ??
    row.completed_at ??
    row.finishedAt ??
    row.finished_at ??
    row.createdAt ??
    row.created_at;

  const completedAt =
    typeof dateValue === 'number'
      ? dateValue
      : dateValue
        ? new Date(dateValue).getTime()
        : Date.now();

  return {
    id: String(row.clientId ?? row.client_id ?? row.id ?? completedAt),
    workoutType: String(
      row.workoutType ?? row.workout_type ?? row.type ?? 'WORKOUT'
    ),
    completedAt: Number.isFinite(completedAt) ? completedAt : Date.now(),
    durationSeconds: asNumber(
      row.durationSeconds ?? row.duration_seconds ?? row.duration
    ),
    exercises,
  };
};

const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString();

const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes >= 60) {
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  }

  return `${minutes}m ${remainingSeconds}s`;
};

export default function WorkoutHistoryScreen({
  navigation,
}: Props) {
  const localWorkouts = useWorkoutStore(
    (state) => state.completedWorkouts
  );

  const [cloudWorkouts, setCloudWorkouts] =
    useState<HistoryWorkout[] | null>(null);

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('ALL');
 const [specificDate, setSpecificDate] = useState<Date | null>(null);
 const [showDatePicker, setShowDatePicker] = useState(false);
 const [temporaryDate, setTemporaryDate] = useState(new Date());

  useEffect(() => {
    let mounted = true;

    const loadHistory = async () => {
      try {
        const response = await apiRequest('/api/workouts/history');

        const rows = Array.isArray(response)
          ? response
          : Array.isArray(response?.workouts)
            ? response.workouts
            : Array.isArray(response?.history)
              ? response.history
              : null;

        if (!rows) {
          throw new Error('Workout history response was not a list.');
        }

        const normalized = rows
          .map(normalizeCloudWorkout)
          .filter(
            (workout: HistoryWorkout | null): workout is HistoryWorkout =>
              workout !== null
          );

        if (mounted) setCloudWorkouts(normalized);
      } catch (error) {
        console.warn('Could not load workout history.', error);
        if (mounted) setCloudWorkouts(null);
      }
    };

    loadHistory();

    return () => {
      mounted = false;
    };
  }, []);

  const allWorkouts = useMemo<HistoryWorkout[]>(() => {
    const local = localWorkouts as any[];

    const cloud = cloudWorkouts ?? [];

    const cloudIds = new Set(cloud.map((workout) => workout.id));

    const localOnly = local
      .filter((workout) => {
        const id = String(workout.clientId ?? workout.id ?? '');
        return id && !cloudIds.has(id);
      })
      .map((workout) => ({
        ...workout,
        id: String(workout.clientId ?? workout.id),
        workoutType: String(workout.workoutType ?? 'WORKOUT'),
        completedAt: asNumber(workout.completedAt, Date.now()),
        durationSeconds: asNumber(workout.durationSeconds),
        exercises: workout.exercises ?? [],
      }));

    return [...cloud, ...localOnly].sort(
      (a, b) => b.completedAt - a.completedAt
    );
  }, [cloudWorkouts, localWorkouts]);

  const filteredWorkouts = useMemo(() => {
    const now = Date.now();
    const query = search.trim().toLowerCase();
    const dateQuery = specificDate
  ? `${specificDate.getFullYear()}-${String(
      specificDate.getMonth() + 1
    ).padStart(2, '0')}-${String(
      specificDate.getDate()
    ).padStart(2, '0')}`
  : '';

    return allWorkouts.filter((workout) => {
      if (
        query &&
        !workout.workoutType.toLowerCase().includes(query)
      ) {
        return false;
      }

      if (dateQuery) {
        const workoutDate = new Date(workout.completedAt)
          .toLocaleDateString('en-CA');

        if (workoutDate !== dateQuery) return false;
      } else if (dateFilter !== 'ALL') {
        const days = Number(dateFilter);
        const cutoff = now - days * 24 * 60 * 60 * 1000;

        if (workout.completedAt < cutoff) return false;
      }

      return true;
    });
  }, [allWorkouts, search, dateFilter, specificDate]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹ BACK</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>ANODOS / TRAINING LOG</Text>
        <Text style={styles.title}>WORKOUT HISTORY</Text>
        <Text style={styles.subtitle}>
          {filteredWorkouts.length} sessions recorded
        </Text>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search workout name..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
        />

        <View style={styles.filterRow}>
          {(['ALL', '7', '30'] as DateFilter[]).map((filter) => (
            <TouchableOpacity
              key={filter}
              onPress={() => {
                setDateFilter(filter);
                setSpecificDate(null);
              }}
              style={[
                styles.filterButton,
                dateFilter === filter && styles.filterButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  dateFilter === filter && styles.filterTextActive,
                ]}
              >
                {filter === 'ALL'
                  ? 'ALL'
                  : filter === '7'
                    ? '7 DAYS'
                    : '30 DAYS'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
  style={styles.searchInput}
  activeOpacity={0.8}
  onPress={() => {
    setTemporaryDate(specificDate ?? new Date());
    setShowDatePicker(true);
  }}
>
  <Text
    style={{
      color: specificDate ? colors.textPrimary : colors.textMuted,
      fontSize: 14,
    }}
  >
    {specificDate
      ? specificDate.toLocaleDateString()
      : 'Select a specific date'}
  </Text>
</TouchableOpacity>

{showDatePicker && (
  <View
    style={{
      backgroundColor: colors.surface,
      borderRadius: radii.card,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      marginBottom: 12,
    }}
  >
    <DateTimePicker
      value={temporaryDate}
      mode="date"
      display="inline"
      maximumDate={new Date()}
      onChange={(
        event: DateTimePickerEvent,
        selectedDate?: Date
      ) => {
        if (selectedDate) {
          setTemporaryDate(selectedDate);
        }
      }}
    />

    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 10,
      }}
    >
      <TouchableOpacity
        onPress={() => setShowDatePicker(false)}
      >
        <Text style={{ color: colors.textMuted, fontWeight: '800' }}>
          CANCEL
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => {
          setSpecificDate(temporaryDate);
          setDateFilter('ALL');
          setShowDatePicker(false);
        }}
      >
        <Text style={{ color: colors.ember, fontWeight: '900' }}>
          APPLY DATE
        </Text>
      </TouchableOpacity>
    </View>
  </View>
)}

        {filteredWorkouts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>NO SESSIONS FOUND</Text>
            <Text style={styles.emptyText}>
              Try another date or search term.
            </Text>
          </View>
        ) : (
          filteredWorkouts.map((workout) => {
            const completedSets = workout.exercises.reduce(
              (total, exercise) =>
                total +
                exercise.sets.filter((set) => set.isCompleted).length,
              0
            );

            return (
              <TouchableOpacity
                key={workout.id}
                style={styles.historyCard}
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate('WorkoutDetails', { workout })
                }
              >
                <View style={styles.cardTop}>
                  <View style={styles.cardTitleArea}>
                    <Text style={styles.workoutName}>
                      {workout.workoutType}
                    </Text>
                    <Text style={styles.workoutDate}>
                      {formatDate(workout.completedAt)}
                    </Text>
                  </View>

                  <Text style={styles.cardArrow}>›</Text>
                </View>

                <Text style={styles.cardMeta}>
                  {workout.exercises.length} exercises · {completedSets} completed sets
                </Text>

                <View style={styles.cardBottom}>
                  <Text style={styles.cardMeta}>
                    {formatDuration(workout.durationSeconds)}
                  </Text>
                  <Text style={styles.cardLink}>VIEW DETAILS →</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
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
    fontSize: 28,
    fontWeight: '900',
    marginTop: 10,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 8,
    marginBottom: 20,
  },
  searchInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.button,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: colors.textPrimary,
    fontSize: 12,
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  filterButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.button,
    paddingVertical: 11,
    alignItems: 'center',
  },
  filterButtonActive: {
    borderColor: colors.ember,
    backgroundColor: colors.surface,
  },
  filterText: {
    color: colors.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  filterTextActive: {
    color: colors.ember,
  },
  historyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 16,
    marginBottom: 12,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitleArea: {
    flex: 1,
  },
  workoutName: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '900',
  },
  workoutDate: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 5,
  },
  cardArrow: {
    color: colors.ember,
    fontSize: 24,
    fontWeight: '700',
  },
  cardMeta: {
    color: colors.textMuted,
    fontSize: 10,
    marginTop: 12,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 14,
    paddingTop: 12,
  },
  cardLink: {
    color: colors.ember,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.card,
    padding: 22,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '900',
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 8,
  },
});
