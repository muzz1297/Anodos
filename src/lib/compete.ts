export type CompeteStatus = {
  active: boolean;
  source: 'subscription' | 'trial' | null;
  trial_available: boolean;
  trial_ends_at: string | null;
};

export const PLAY_SUBSCRIPTIONS =
  'https://play.google.com/store/account/subscriptions';

export type CompeteAccess = { currentUser: boolean; friend: boolean };

/** Both people need Compete. Says who is missing it. */
export const rivalryState = (access: CompeteAccess | null) => {
  if (!access?.currentUser) return 'LOCKED';
  return access.friend ? 'ACTIVE' : 'RIVAL LOCKED';
};

export const daysLeft = (endsAt: string) => {
  const days = Math.max(
    0,
    Math.ceil((new Date(endsAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
  );

  return `${days} ${days === 1 ? 'DAY' : 'DAYS'} LEFT`;
};

/** "P1M" is "month", "P3M" is "3 months". */
export const billingPeriod = (period: string | null) => {
  const [, count, unit] = period?.match(/^P(\d+)([DWMY])$/) ?? [];
  const name = { D: 'day', W: 'week', M: 'month', Y: 'year' }[unit];

  if (!name) return null;
  return count === '1' ? name : `${count} ${name}s`;
};

export type Consistency = {
  days_this_week: number;
  days_last_30: number;
  /** Null until that person has chosen their rest days. */
  streak_days: number | null;
};

// Which day a late workout counts for depends on where the user is.
export const timeZoneQuery = () =>
  `tz=${encodeURIComponent(
    Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC'
  )}`;

export const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

/** Someone without rest days has no streak yet. */
export const showScore = (score: number | null, word: string) =>
  score === null ? 'NOT SET' : plural(score, word);
