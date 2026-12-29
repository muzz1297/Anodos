import type { Prisma } from '@prisma/client';
import { dayNumberIn } from './consistency';
import { dateOfDay } from './restDays';

export const METRIC_NAMES: Record<string, string> = {
  TRAINING_DAYS: 'Most training days',
  VOLUME: 'Most weight lifted',
  REPS: 'Most reps',
};
export const CHALLENGE_METRICS = Object.keys(METRIC_NAMES);
export const CHALLENGE_LENGTHS = [7, 14, 30];

const PLAYER_SELECT = {
  select: { id: true, unique_id: true, username: true, name: true },
};

export const CHALLENGE_INCLUDE = {
  creator: PLAYER_SELECT,
  opponent: PLAYER_SELECT,
} satisfies Prisma.ChallengeInclude;

type Dates = {
  status: string;
  time_zone: string;
  first_day: Date | null;
  last_day: Date | null;
};

export type ChallengePhase =
  | 'PENDING'
  | 'DECLINED'
  | 'LEFT'
  | 'UPCOMING'
  | 'ACTIVE'
  | 'CLOSING'
  | 'FINISHED';

const todayIn = (timeZone: string, now: Date) =>
  dateOfDay(dayNumberIn(timeZone)(now));

export const addDays = (date: Date, days: number) =>
  new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

/** Starts tomorrow, so nobody has a head start from today's workout. */
export function challengeDates(days: number, timeZone: string, now = new Date()) {
  const today = todayIn(timeZone, now);

  return { first_day: addDays(today, 1), last_day: addDays(today, days) };
}

export function challengePhase(
  { status, time_zone, first_day, last_day }: Dates,
  now = new Date()
): ChallengePhase {
  if (status !== 'ACCEPTED' || !first_day || !last_day) {
    return status as 'PENDING' | 'DECLINED' | 'LEFT';
  }

  const today = todayIn(time_zone, now);

  if (today < first_day) return 'UPCOMING';
  if (today <= last_day) return 'ACTIVE';
  // One more day to upload workouts that were logged offline.
  return today <= addDays(last_day, 1) ? 'CLOSING' : 'FINISHED';
}

/** Two people can only have one of these at a time for the same metric. */
export const isOpen = (challenge: Dates) =>
  ['PENDING', 'UPCOMING', 'ACTIVE'].includes(challengePhase(challenge));

/** Results become final at midnight. Nobody wants a notification then. */
export const isResultDue = (challenge: Dates, now = new Date()) =>
  challengePhase(challenge, now) === 'FINISHED' &&
  Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: challenge.time_zone,
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(now)
  ) >= 9;

export const challengeDaysLeft = (
  { time_zone, last_day }: Dates,
  now = new Date()
) =>
  last_day
    ? Math.round(
        (last_day.getTime() - todayIn(time_zone, now).getTime()) /
          (24 * 60 * 60 * 1000)
      ) + 1
    : 0;

type Workout = {
  completed_at: Date | null;
  created_at: Date;
  exercises: {
    sets: { is_completed: boolean; weight: number | null; reps: number | null }[];
  }[];
};

/** One player's score. Weights are in kg. */
export function challengeScore(
  metric: string,
  { time_zone, first_day, last_day }: Dates,
  workouts: Workout[]
): number {
  if (!first_day || !last_day) return 0;

  const dayNumber = dayNumberIn(time_zone);
  const dayOf = (date: Date) => dateOfDay(dayNumber(date));
  const counted = workouts.filter(
    ({ completed_at, created_at }) =>
      completed_at &&
      dayOf(completed_at) >= first_day &&
      dayOf(completed_at) <= last_day &&
      dayOf(created_at) <= addDays(last_day, 1)
  );

  if (metric === 'TRAINING_DAYS') {
    return new Set(counted.map((workout) => dayNumber(workout.completed_at!)))
      .size;
  }

  let total = 0;

  for (const set of counted.flatMap((workout) =>
    workout.exercises.flatMap((exercise) => exercise.sets)
  )) {
    if (!set.is_completed) continue;
    total += (set.reps ?? 0) * (metric === 'VOLUME' ? (set.weight ?? 0) : 1);
  }

  // Pounds are stored as kg, and tiny rounding differences must still tie.
  return Math.round(total * 10) / 10;
}
