import { plural } from './compete';

export type Activity = {
  id: string;
  is_me: boolean;
  user: { unique_id: string; username: string; name: string | null };
  workout_type: string;
  completed_at: string;
  duration_seconds: number;
  exercise_count: number;
  set_count: number;
  /** Weights are in kg. */
  records: {
    name: string;
    weight: number;
    reps: number;
    is_bodyweight: boolean;
  }[];
};

export type ActivityPage = {
  sharing: boolean;
  has_friends: boolean;
  activity: Activity[];
  /** Pass as `before` for the next page. Null on the last one. */
  next: string | null;
};

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const timeAgo = (date: string, now = Date.now()) => {
  const time = new Date(date).getTime();
  const age = now - time;

  if (age < MINUTE) return 'Just now';
  if (age < HOUR) return `${Math.floor(age / MINUTE)} min ago`;
  if (age < 24 * HOUR) return `${plural(Math.floor(age / HOUR), 'hour')} ago`;
  if (age < 7 * 24 * HOUR) {
    return `${plural(Math.floor(age / (24 * HOUR)), 'day')} ago`;
  }

  return new Date(time).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
};
