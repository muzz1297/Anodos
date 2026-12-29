import type { Prisma } from '@prisma/client';
import { bestLifts } from './workouts';

/** What friends may see of a workout. Never notes, or every single set. */
export const ACTIVITY_SELECT = {
  id: true,
  workout_type: true,
  completed_at: true,
  duration_seconds: true,
  user: { select: { id: true, unique_id: true, username: true, name: true } },
  exercises: {
    select: {
      beat_record: true,
      exercise: {
        select: { exercise_id: true, name: true, is_bodyweight: true },
      },
      sets: { select: { is_completed: true, weight: true, reps: true } },
    },
    orderBy: { order_index: 'asc' },
  },
} satisfies Prisma.WorkoutSessionSelect;

type SharedWorkout = Prisma.WorkoutSessionGetPayload<{
  select: typeof ACTIVITY_SELECT;
}>;

/** Weights are in kg. */
export function describeActivity(workout: SharedWorkout, viewerId: string) {
  const { user, exercises } = workout;
  const done = exercises.filter(({ sets }) =>
    sets.some((set) => set.is_completed)
  );
  const records = done.filter((exercise) => exercise.beat_record);
  const details = new Map(
    records.map(({ exercise }) => [exercise.exercise_id, exercise])
  );

  return {
    id: workout.id,
    is_me: user.id === viewerId,
    user: {
      unique_id: user.unique_id,
      username: user.username,
      name: user.name,
    },
    workout_type: workout.workout_type,
    completed_at: workout.completed_at,
    duration_seconds: workout.duration_seconds,
    exercise_count: new Set(done.map(({ exercise }) => exercise.exercise_id))
      .size,
    set_count: done
      .flatMap(({ sets }) => sets)
      .filter((set) => set.is_completed).length,
    records: [...bestLifts(records)].map(([exerciseId, lift]) => ({
      ...lift,
      name: details.get(exerciseId)!.name,
      is_bodyweight: details.get(exerciseId)!.is_bodyweight,
    })),
  };
}
