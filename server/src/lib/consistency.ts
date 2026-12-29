import { streakDays, weekStart, type RestDayPlan } from './restDays';

export type Consistency = {
  days_this_week: number;
  days_last_30: number;
  /** Null until the user has chosen their rest days. */
  streak_days: number | null;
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

/** Only days count: two workouts on one day are one training day. */
export function consistency(
  completedAt: Date[],
  restDayPlans: RestDayPlan[],
  timeZone: string,
  now = new Date()
): Consistency {
  const dayNumber = dayNumberIn(timeZone);
  const today = dayNumber(now);
  const days = new Set(
    completedAt.map(dayNumber).filter((day) => day <= today)
  );

  return {
    days_this_week: [...days].filter((day) => day >= weekStart(today)).length,
    days_last_30: [...days].filter((day) => day > today - 30).length,
    streak_days: streakDays(days, restDayPlans, today),
  };
}
