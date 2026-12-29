import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  challengeDates,
  challengeDaysLeft,
  challengePhase,
  challengeScore,
} from '../src/lib/challenges';

const accepted = {
  status: 'ACCEPTED',
  time_zone: 'Asia/Kolkata',
  first_day: new Date('2026-06-10'),
  last_day: new Date('2026-06-16'),
};
const set = (weight: number | null, reps: number, is_completed = true) => ({
  weight,
  reps,
  is_completed,
});
const workout = (
  completed: string,
  sets: ReturnType<typeof set>[] = [],
  uploaded = completed
) => ({
  completed_at: new Date(completed),
  created_at: new Date(uploaded),
  exercises: [{ sets }],
});

test('it runs for the chosen days, starting tomorrow in the local time zone', () => {
  // 20:00 in UTC on the 9th is already the 10th in India.
  const now = new Date('2026-06-09T20:00:00Z');

  assert.deepEqual(challengeDates(7, 'UTC', now), {
    first_day: new Date('2026-06-10'),
    last_day: new Date('2026-06-16'),
  });
  assert.deepEqual(challengeDates(7, 'Asia/Kolkata', now), {
    first_day: new Date('2026-06-11'),
    last_day: new Date('2026-06-17'),
  });
});

test('phases change at local midnight', () => {
  const phase = (now: string) => challengePhase(accepted, new Date(now));

  // Midnight in India is 18:30 in UTC.
  assert.equal(phase('2026-06-09T18:29:00Z'), 'UPCOMING');
  assert.equal(phase('2026-06-09T18:30:00Z'), 'ACTIVE');
  assert.equal(phase('2026-06-16T18:29:00Z'), 'ACTIVE');
  assert.equal(phase('2026-06-16T18:30:00Z'), 'CLOSING');
  assert.equal(phase('2026-06-17T18:30:00Z'), 'FINISHED');
  assert.equal(
    challengeDaysLeft(accepted, new Date('2026-06-16T10:00:00Z')),
    1
  );
  assert.equal(challengePhase({ ...accepted, status: 'LEFT' }), 'LEFT');
});

test('only workouts inside the challenge count', () => {
  const days = (...workouts: ReturnType<typeof workout>[]) =>
    challengeScore('TRAINING_DAYS', accepted, workouts);

  assert.equal(
    days(
      workout('2026-06-09T18:00:00Z'), // the 9th in India
      workout('2026-06-09T19:00:00Z'), // the 10th
      workout('2026-06-10T10:00:00Z'), // the 10th again
      workout('2026-06-16T10:00:00Z'),
      workout('2026-06-16T19:00:00Z') // the 17th
    ),
    2
  );
});

test('late uploads count for one more day', () => {
  const uploaded = (at: string) =>
    challengeScore('TRAINING_DAYS', accepted, [
      workout('2026-06-16T10:00:00Z', [], at),
    ]);

  assert.equal(uploaded('2026-06-17T18:00:00Z'), 1);
  assert.equal(uploaded('2026-06-17T19:00:00Z'), 0);
});

test('weight and reps add up completed sets only', () => {
  const workouts = [
    workout('2026-06-10T10:00:00Z', [
      set(100, 5),
      set(100, 5, false),
      set(null, 20),
    ]),
    workout('2026-06-11T10:00:00Z', [set(50, 10)]),
  ];

  assert.equal(challengeScore('VOLUME', accepted, workouts), 1000);
  assert.equal(challengeScore('REPS', accepted, workouts), 35);

  // The same pounds in a different order must tie.
  const pounds = [135, 185, 95].map((lb) => set(lb * 0.45359237, 7));
  const score = (sets: typeof pounds) =>
    challengeScore('VOLUME', accepted, [workout('2026-06-10T10:00:00Z', sets)]);
  assert.equal(score(pounds), score([...pounds].reverse()));
});
