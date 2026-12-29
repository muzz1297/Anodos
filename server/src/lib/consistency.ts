export type Consistency = {
  days_this_week: number;
  days_last_30: number;
  /** Weeks in a row in which the user reached their own weekly goal. */
  goal_streak_weeks: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Uses the caller's time zone if it is a real one, otherwise UTC. */
export function parseTimeZone(value: unknown): string {
  const timeZone = String(value || 'UTC');

  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return timeZone;
  } catch {
    return 'UTC';
  }
}

/**
 * Turns moments into calendar days, numbered so they can be subtracted.
 * Which day a late workout belongs to depends on the time zone.
 */
export function dayNumberIn(timeZone: string) {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });

  return (date: Date): number => {
    const part = Object.fromEntries(
      format.formatToParts(date).map(({ type, value }) => [type, Number(value)])
    );

    return Date.UTC(part.year, part.month - 1, part.day) / DAY_MS;
  };
}

// Day 0 (1 January 1970) was a Thursday. Weeks start on Monday.
const weekStart = (day: number) => day - ((day + 3) % 7);

/** Only days count: two workouts on one day are one training day. */
export function consistency(
  completedAt: Date[],
  weeklyGoal: number,
  timeZone: string,
  now = new Date()
): Consistency {
  const dayNumber = dayNumberIn(timeZone);
  const today = dayNumber(now);
  const days = new Set(
    completedAt.map(dayNumber).filter((day) => day <= today)
  );

  const daysPerWeek = new Map<number, number>();
  for (const day of days) {
    const week = weekStart(day);
    daysPerWeek.set(week, (daysPerWeek.get(week) ?? 0) + 1);
  }

  const thisWeek = weekStart(today);
  const reached = (week: number) => (daysPerWeek.get(week) ?? 0) >= weeklyGoal;

  // A week still in progress can add to the streak but not break it.
  let streak = reached(thisWeek) ? 1 : 0;
  for (let week = thisWeek - 7; reached(week); week -= 7) streak++;

  return {
    days_this_week: daysPerWeek.get(thisWeek) ?? 0,
    days_last_30: [...days].filter((day) => day > today - 30).length,
    goal_streak_weeks: streak,
  };
}
