const LB_TO_KG = 0.45359237;

export type ParsedSet = {
  set_number: number;
  weight: number | null; // always kg
  reps: number | null;
  rpe: number | null;
  notes: string | null;
  is_completed: boolean;
  logged_via: 'MANUAL' | 'CAMERA_COUNT';
  camera_counted_reps: number | null;
};

export type ParsedExercise = {
  exerciseId: string;
  sets: ParsedSet[];
};

export type ParsedWorkout = {
  clientId: string;
  workoutType: string;
  startedAt: Date;
  completedAt: Date;
  durationSeconds: number;
  exercises: ParsedExercise[];
};

/** A problem with the submitted workout that the client should be told about. */
export class WorkoutValidationError extends Error {}

const isBlank = (value: unknown) =>
  value === null || value === undefined || value === '';

function optionalNumber(
  value: unknown,
  label: string,
  { integer = false, max }: { integer?: boolean; max: number }
): number | null {
  if (isBlank(value)) return null;

  const parsed = Number(value);

  if (
    !Number.isFinite(parsed) ||
    parsed < 0 ||
    parsed > max ||
    (integer && !Number.isInteger(parsed))
  ) {
    throw new WorkoutValidationError(`Invalid ${label}`);
  }

  return parsed;
}

function parseSet(set: any, index: number, unit: 'kg' | 'lb'): ParsedSet {
  if (!set || typeof set !== 'object') {
    throw new WorkoutValidationError('Invalid set');
  }

  const weight = optionalNumber(set.weight, 'weight', { max: 5000 });
  const loggedVia = set.loggedVia ?? 'MANUAL';

  if (loggedVia !== 'MANUAL' && loggedVia !== 'CAMERA_COUNT') {
    throw new WorkoutValidationError('Invalid loggedVia value');
  }

  return {
    // Numbered by position, so the (exercise, set_number) pair is always unique.
    set_number: index + 1,
    weight: weight !== null && unit === 'lb' ? weight * LB_TO_KG : weight,
    reps: optionalNumber(set.reps, 'reps', { integer: true, max: 10000 }),
    rpe: optionalNumber(set.rpe, 'RPE', { max: 10 }),
    notes: typeof set.notes === 'string' ? set.notes : null,
    is_completed: set.isCompleted === true,
    logged_via: loggedVia,
    camera_counted_reps: optionalNumber(
      set.cameraCountedReps,
      'cameraCountedReps',
      { integer: true, max: 10000 }
    ),
  };
}

/** Validates a completed workout sent by the app and converts weights to kg. */
export function parseCompletedWorkout(body: any): ParsedWorkout {
  const {
    client_id,
    workout_type,
    unit_preference,
    started_at,
    completed_at,
    exercises,
  } = body ?? {};

  if (
    typeof client_id !== 'string' ||
    !client_id.trim() ||
    typeof workout_type !== 'string' ||
    !workout_type.trim() ||
    !['kg', 'lb'].includes(unit_preference) ||
    !Array.isArray(exercises)
  ) {
    throw new WorkoutValidationError('Invalid completed workout data');
  }

  const startedAt = new Date(started_at);
  const completedAt = new Date(completed_at);

  if (
    !Number.isFinite(startedAt.getTime()) ||
    !Number.isFinite(completedAt.getTime()) ||
    completedAt <= startedAt
  ) {
    throw new WorkoutValidationError('Invalid workout dates');
  }

  if (exercises.length === 0) {
    throw new WorkoutValidationError(
      'Workout must contain at least one exercise'
    );
  }

  const parsedExercises = exercises.map((exercise: any): ParsedExercise => {
    if (
      !exercise ||
      typeof exercise.exerciseId !== 'string' ||
      !Array.isArray(exercise.sets)
    ) {
      throw new WorkoutValidationError('Invalid exercise');
    }

    return {
      exerciseId: exercise.exerciseId,
      sets: exercise.sets.map((set: any, index: number) =>
        parseSet(set, index, unit_preference)
      ),
    };
  });

  const hasCompletedSet = parsedExercises.some((exercise) =>
    exercise.sets.some((set) => set.is_completed && (set.reps ?? 0) > 0)
  );

  if (!hasCompletedSet) {
    throw new WorkoutValidationError(
      'Complete at least one set before syncing'
    );
  }

  return {
    clientId: client_id,
    workoutType: workout_type.trim(),
    startedAt,
    completedAt,
    durationSeconds: Math.floor(
      (completedAt.getTime() - startedAt.getTime()) / 1000
    ),
    exercises: parsedExercises,
  };
}

export type Lift = { weight: number; reps: number };

/** Heavier wins; at equal weight, more reps wins. */
export const isBetterLift = (candidate: Lift, current: Lift | undefined) =>
  !current ||
  candidate.weight > current.weight ||
  (candidate.weight === current.weight && candidate.reps > current.reps);

type SavedExercise = {
  exercise: { exercise_id: string; is_bodyweight: boolean };
  sets: { is_completed: boolean; weight: number | null; reps: number | null }[];
};

/** The best completed set of each exercise, keyed by library exercise_id. */
export function bestLifts(exercises: SavedExercise[]): Map<string, Lift> {
  const best = new Map<string, Lift>();

  for (const { exercise, sets } of exercises) {
    for (const set of sets) {
      if (!set.is_completed || !set.reps) continue;
      if (set.weight === null && !exercise.is_bodyweight) continue;

      const lift = { weight: set.weight ?? 0, reps: set.reps };

      if (isBetterLift(lift, best.get(exercise.exercise_id))) {
        best.set(exercise.exercise_id, lift);
      }
    }
  }

  return best;
}
