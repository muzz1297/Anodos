import { plural } from './compete';
import { formatWeight, type WeightUnit } from './units';

export type ChallengeMetric = 'TRAINING_DAYS' | 'VOLUME' | 'REPS';

export type Challenge = {
  id: string;
  metric: ChallengeMetric;
  days: number;
  phase:
    | 'PENDING'
    | 'DECLINED'
    | 'LEFT'
    | 'UPCOMING'
    | 'ACTIVE'
    | 'CLOSING'
    | 'FINISHED';
  created_by_me: boolean;
  left_by_me: boolean;
  rival: { unique_id: string; username: string; name: string | null };
  days_left: number;
  /** Null until the challenge has started. Weights are in kg. */
  scores: { mine: number; rival: number } | null;
};

export const METRICS: Record<
  ChallengeMetric,
  { emoji: string; title: string; detail: string }
> = {
  TRAINING_DAYS: {
    emoji: '🔥',
    title: 'Most training days',
    detail: 'Every day with a workout counts once.',
  },
  VOLUME: {
    emoji: '🏋️',
    title: 'Most weight lifted',
    detail: 'Weight × reps of every completed set.',
  },
  REPS: {
    emoji: '💪',
    title: 'Most reps',
    detail: 'Reps of every completed set, bodyweight included.',
  },
};

export const CHALLENGE_LENGTHS = [7, 14, 30];

export const showChallengeScore = (
  metric: ChallengeMetric,
  score: number,
  unit: WeightUnit
) =>
  metric === 'TRAINING_DAYS'
    ? plural(score, 'day')
    : metric === 'REPS'
      ? plural(score, 'rep')
      : `${formatWeight(score, unit)} ${unit}`;
