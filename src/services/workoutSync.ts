import { ApiError, apiRequest } from '../lib/api';
import {
  useWorkoutStore,
  type CompletedWorkout,
} from '../store/workoutStore';

const toPayload = (workout: CompletedWorkout) => ({
  client_id: workout.id,
  workout_type: workout.workoutType,
  unit_preference: workout.unitPreference ?? 'kg',
  started_at: new Date(workout.startedAt).toISOString(),
  completed_at: new Date(workout.completedAt).toISOString(),
  exercises: workout.exercises.map((exercise) => ({
    exerciseId: exercise.exerciseId,
    sets: exercise.sets.map((set) => ({
      weight: set.weight.trim() === '' ? null : Number(set.weight),
      reps: set.reps.trim() === '' ? null : Number(set.reps),
      rpe: set.rpe ?? null,
      notes: set.notes ?? null,
      isCompleted: set.isCompleted,
      loggedVia: set.loggedVia,
      cameraCountedReps: set.cameraCountedReps ?? null,
    })),
  })),
});

let running: Promise<void> | null = null;

async function uploadAll() {
  const { accountId, completedWorkouts } = useWorkoutStore.getState();

  // Oldest first, so personal records get the right dates.
  for (const workout of [...completedWorkouts].reverse()) {
    if (useWorkoutStore.getState().accountId !== accountId) return;

    try {
      await apiRequest('/api/workouts/sync', 'POST', toPayload(workout));
      useWorkoutStore.getState().markSynced(workout.id);
    } catch (error) {
      console.warn('Workout upload failed:', error);

      // One rejected workout must not hold back the others. Anything else
      // (offline, server down, logged out) would fail for all of them.
      if (!(error instanceof ApiError && error.status === 400)) return;
    }
  }
}

/**
 * Uploads the workouts that are only on this device. Never throws: whatever
 * could not be uploaded stays in the store and is tried again next time.
 */
export function syncPendingWorkouts(): Promise<void> {
  running ??= uploadAll().finally(() => {
    running = null;
  });

  return running;
}
