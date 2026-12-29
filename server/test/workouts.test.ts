import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bestLifts,
  isBetterLift,
  parseCompletedWorkout,
  WorkoutValidationError,
} from '../src/lib/workouts';

const workout = (sets: object[], overrides: object = {}) => ({
  client_id: 'w1',
  workout_type: ' Push ',
  unit_preference: 'kg',
  started_at: '2026-01-01T10:00:00Z',
  completed_at: '2026-01-01T11:00:00Z',
  exercises: [{ exerciseId: 'bench-press', sets }],
  ...overrides,
});

const done = (weight: unknown, reps: unknown) => ({
  weight,
  reps,
  isCompleted: true,
});

test('converts lb to kg and numbers sets by position', () => {
  const parsed = parseCompletedWorkout(
    workout([done(220, 5), done('', '8')], { unit_preference: 'lb' })
  );
  const [first, second] = parsed.exercises[0].sets;

  assert.ok(Math.abs(first.weight! - 99.79) < 0.01);
  assert.equal(second.weight, null);
  assert.equal(second.reps, 8);
  assert.deepEqual([first.set_number, second.set_number], [1, 2]);
  assert.equal(parsed.durationSeconds, 3600);
  assert.equal(parsed.workoutType, 'Push');
});

test('rejects bad numbers instead of storing them', () => {
  for (const bad of [
    done('abc', 5),
    done(-1, 5),
    done(100, 5.5),
    done(100, -2),
  ]) {
    assert.throws(
      () => parseCompletedWorkout(workout([bad])),
      WorkoutValidationError
    );
  }
});

test('rejects malformed bodies', () => {
  for (const bad of [
    undefined,
    {},
    workout([]),
    workout([{ weight: 100, reps: 5, isCompleted: false }]),
    workout([done(100, 5)], { completed_at: '2025-01-01T00:00:00Z' }),
    workout([done(100, 5)], { exercises: [null] }),
  ]) {
    assert.throws(() => parseCompletedWorkout(bad), WorkoutValidationError);
  }
});

test('a lift is better by weight, then by reps', () => {
  assert.ok(isBetterLift({ weight: 100, reps: 1 }, undefined));
  assert.ok(isBetterLift({ weight: 101, reps: 1 }, { weight: 100, reps: 9 }));
  assert.ok(isBetterLift({ weight: 100, reps: 6 }, { weight: 100, reps: 5 }));
  assert.ok(!isBetterLift({ weight: 100, reps: 5 }, { weight: 100, reps: 5 }));
});

test('best lifts ignore unfinished sets and weightless loaded lifts', () => {
  const set = (weight: number | null, reps: number, is_completed = true) => ({
    weight,
    reps,
    is_completed,
  });
  const best = bestLifts([
    {
      exercise: { exercise_id: 'squat', is_bodyweight: false },
      sets: [set(100, 5), set(120, 3), set(200, 1, false), set(null, 50)],
    },
    {
      exercise: { exercise_id: 'push-ups', is_bodyweight: true },
      sets: [set(null, 20), set(null, 30)],
    },
  ]);

  assert.deepEqual(best.get('squat'), { weight: 120, reps: 3 });
  assert.deepEqual(best.get('push-ups'), { weight: 0, reps: 30 });
});
