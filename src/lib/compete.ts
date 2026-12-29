export type CompeteStatus = {
  active: boolean;
  source: 'subscription' | 'trial' | null;
  trial_available: boolean;
  trial_ends_at: string | null;
};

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

export type Consistency = {
  days_this_week: number;
  days_last_30: number;
  goal_streak_weeks: number;
};

// Which day a late workout counts for depends on where the user is.
export const timeZoneQuery = () =>
  `tz=${encodeURIComponent(
    Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC'
  )}`;

export const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;
