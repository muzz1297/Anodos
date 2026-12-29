import type { WeightUnit } from './units';

export type HistoryWorkout = {
  id: string;
  workoutType: string;
  completedAt: number;
  durationSeconds: number;
  unitPreference?: WeightUnit;
  exercises: {
    exerciseId: string;
    name: string;
    muscleGroup: string;
    isBodyweight: boolean;
    sets: {
      id: string;
      setNumber: number;
      isCompleted: boolean;
      weight: string;
      reps: string;
    }[];
  }[];
};

/** Converts a workout from the API into the shape the screens use. */
export const fromCloudWorkout = (row: any): HistoryWorkout => ({
  id: String(row.client_id ?? row.id),
  workoutType: row.workout_type,
  completedAt: new Date(row.completed_at).getTime(),
  durationSeconds: row.duration_seconds ?? 0,
  // The server stores every weight in kg.
  unitPreference: 'kg',
  exercises: (row.exercises ?? []).map((entry: any) => ({
    exerciseId: entry.id,
    name: entry.exercise?.name ?? 'Exercise',
    muscleGroup: entry.exercise?.muscle_group ?? '',
    isBodyweight: Boolean(entry.exercise?.is_bodyweight),
    sets: (entry.sets ?? []).map((set: any) => ({
      id: set.id,
      setNumber: set.set_number,
      isCompleted: Boolean(set.is_completed),
      weight: String(set.weight ?? ''),
      reps: String(set.reps ?? ''),
    })),
  })),
});

/** Cloud workouts plus the ones still waiting on this device, newest first. */
export const mergeWorkouts = (
  cloud: HistoryWorkout[],
  waiting: HistoryWorkout[]
) => {
  const cloudIds = new Set(cloud.map((workout) => workout.id));

  return [
    ...waiting.filter((workout) => !cloudIds.has(workout.id)),
    ...cloud,
  ].sort((a, b) => b.completedAt - a.completedAt);
};

export const countCompletedSets = (workout: HistoryWorkout) =>
  workout.exercises.reduce(
    (total, exercise) =>
      total + exercise.sets.filter((set) => set.isCompleted).length,
    0
  );

export const getDateKey = (timestamp: number) => {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};
